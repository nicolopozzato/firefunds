<?php

namespace App\Account\Controller;

use App\Core\Controller\ResolvesCurrentUser;
use App\Core\Exception\ApiException;
use App\Core\Exception\ErrorCode;
use App\Core\Period\CalendarRange;
use App\Account\DTO\AccountDistributionsResponse;
use App\Account\DTO\AccountAuditLogResponse;
use App\Account\DTO\AccountListQuery;
use App\Account\DTO\AccountResponse;
use App\Account\DTO\AccountValueHistoryPointResponse;
use App\Account\DTO\BalancePointResponse;
use App\Account\DTO\CreateAccountRequest;
use App\Account\DTO\MoveAccountRequest;
use App\Account\DTO\ReconcileAccountRequest;
use App\Account\DTO\UpdateAccountRequest;
use App\Account\DTO\DeleteAccountQuery;
use App\Account\Service\AccountDeletionService;
use App\Account\Service\AccountService;
use App\Account\Service\AccountReconciliation;
use App\Account\Service\AssetValueHistory;
use App\Core\Pagination\PaginatedResponse;
use App\Core\Pagination\PaginationParams;
use App\Core\Period\UserDayRange;
use App\Entity\AccountType;
use App\Investment\Service\OpenPositionService;
use App\Repository\AccountAdjustmentRepository;
use App\Repository\AccountAuditLogRepository;
use App\Repository\AccountRepository;
use App\Repository\InvestmentTransactionRepository;
use App\Repository\TransactionRepository;
use App\Transaction\DTO\DistributionEntryResponse;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\MapQueryString;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api/accounts')]
class AccountController extends AbstractController
{
    use ResolvesCurrentUser;

    public function __construct(
        private readonly AccountRepository $accountRepository,
        private readonly AccountService $accountService,
        private readonly AccountDeletionService $accountDeletionService,
        private readonly TransactionRepository $transactionRepository,
        private readonly InvestmentTransactionRepository $investmentTransactionRepository,
        private readonly OpenPositionService $openPositionService,
        private readonly AccountAdjustmentRepository $accountAdjustmentRepository,
        private readonly AccountAuditLogRepository $accountAuditLogRepository,
        private readonly AssetValueHistory $assetValueHistory,
        private readonly AccountReconciliation $accountReconciliation,
    ) {
    }

    #[Route('/{type}', name: 'api_accounts_list', methods: ['GET'], requirements: ['type' => 'asset|expense|revenue'])]
    public function list(string $type, Request $request, #[MapQueryString] AccountListQuery $filter = new AccountListQuery()): JsonResponse
    {
        $user = $this->getCurrentUser();
        $params = PaginationParams::fromRequest($request, $user);

        [$accounts, $total] = $this->accountRepository->findByUserAndTypePaginated(
            $user,
            AccountType::from($type),
            $params,
            $filter->isActive(),
            $filter->assetKind(),
        );

        $items = $this->toResponseBatch($accounts, $this->balanceDay($request));

        return $this->json(PaginatedResponse::create($items, $total, $params));
    }

    #[Route('/{id}', name: 'api_accounts_get', methods: ['GET'], requirements: ['id' => '[0-9a-fA-F-]{36}'])]
    public function get(string $id, Request $request): JsonResponse
    {
        return $this->json($this->toResponse($this->findOwnedAccount($id), $this->balanceDay($request)));
    }

    /** The account's history: created, what each update changed, deleted. Newest first. */
    #[Route('/{id}/audit-log', name: 'api_accounts_audit_log', methods: ['GET'], requirements: ['id' => '[0-9a-fA-F-]{36}'])]
    public function auditLog(string $id): JsonResponse
    {
        return $this->json(array_map(
            AccountAuditLogResponse::fromEntity(...),
            $this->accountAuditLogRepository->findByAccount($this->findOwnedAccount($id)),
        ));
    }

    #[Route('/{id}/balance-history', name: 'api_accounts_balance_history', methods: ['GET'], requirements: ['id' => '[0-9a-fA-F-]{36}'])]
    public function balanceHistory(string $id, Request $request): JsonResponse
    {
        $account = $this->findOwnedAccount($id);
        [$from, $to] = CalendarRange::orThisMonth($request->query->get('from'), $request->query->get('to'), $this->getCurrentUser());

        $points = $this->accountRepository->getDailyBalanceHistory($account, $from, $to);

        return $this->json(array_map(
            static fn (array $point) => new BalancePointResponse($point['date'], $point['balance']),
            $points
        ));
    }

    #[Route('/{id}/value-history', name: 'api_accounts_value_history', methods: ['GET'], requirements: ['id' => '[0-9a-fA-F-]{36}'])]
    public function valueHistory(string $id, Request $request): JsonResponse
    {
        $account = $this->findOwnedAccount($id);
        [$from, $to] = CalendarRange::orThisMonth($request->query->get('from'), $request->query->get('to'), $this->getCurrentUser());

        $values = $this->assetValueHistory->forAccounts([$account], $from, $to);

        $points = [];
        foreach (array_keys($values->cashByAccount[$account->getId()->toRfc4122()] ?? []) as $date) {
            $points[] = new AccountValueHistoryPointResponse(
                date: $date,
                available: $values->cashOn($account->getId()->toRfc4122(), $date),
                invested: $values->investedOn($account->getId()->toRfc4122(), $date),
                total: $values->valueOn($account->getId()->toRfc4122(), $date),
            );
        }

        return $this->json($points);
    }

    #[Route('/{id}/distributions', name: 'api_accounts_distributions', methods: ['GET'], requirements: ['id' => '[0-9a-fA-F-]{36}'])]
    public function distributions(string $id, Request $request): JsonResponse
    {
        $account = $this->findOwnedAccount($id);
        // Transactions in the period: the user's calendar days.
        [$from, $to] = UserDayRange::fromRequest($request, $this->getCurrentUser());

        $toEntry = static fn (array $row) => new DistributionEntryResponse(
            id: $row['id'],
            name: $row['name'],
            total: $row['total'],
        );

        return $this->json(new AccountDistributionsResponse(
            expenses: array_map($toEntry, $this->transactionRepository->sumByCategoryForAccountExpenses($account, $from, $to)),
            income: array_map($toEntry, $this->transactionRepository->sumByCategoryForAccountIncome($account, $from, $to)),
        ));
    }

    /**
     * Open positions on an investment account, each enriched with live market
     * data and its own daily value/cost-basis history over the given range —
     * the data behind the account detail page's "Open positions" section. Only
     * this account's own positions: no cross-broker aggregation (that's
     * Investments -> Overview, PortfolioController).
     */
    #[Route('/{id}/positions', name: 'api_accounts_positions', methods: ['GET'], requirements: ['id' => '[0-9a-fA-F-]{36}'])]
    public function positions(string $id, Request $request): JsonResponse
    {
        $account = $this->findOwnedAccount($id);
        [$from, $to] = CalendarRange::orThisMonth($request->query->get('from'), $request->query->get('to'), $this->getCurrentUser());

        return $this->json($this->openPositionService->forAccount($account, $from, $to));
    }

    #[Route('/{type}', name: 'api_accounts_create', methods: ['POST'], requirements: ['type' => 'asset|expense|revenue'])]
    public function create(string $type, #[MapRequestPayload] CreateAccountRequest $request): JsonResponse
    {
        if ($request->type !== $type) {
            throw new BadRequestHttpException('Route type and payload type must match.');
        }

        $account = $this->accountService->create($this->getCurrentUser(), $request);

        return $this->json($this->toResponse($account), 201);
    }

    #[Route('/{id}', name: 'api_accounts_update', methods: ['PUT', 'PATCH'], requirements: ['id' => '[0-9a-fA-F-]{36}'])]
    public function update(string $id, #[MapRequestPayload] UpdateAccountRequest $request): JsonResponse
    {
        $account = $this->findOwnedAccount($id);

        $account = $this->accountService->update($account, $request);

        return $this->json($this->toResponse($account));
    }

    /**
     * Puts the account right after or right before another one of its type
     * (dragged on the accounts list); every list of accounts follows this order.
     */
    #[Route('/{id}/position', name: 'api_accounts_move', methods: ['PUT'], requirements: ['id' => '[0-9a-fA-F-]{36}'])]
    public function move(string $id, #[MapRequestPayload] MoveAccountRequest $request): JsonResponse
    {
        $this->accountService->move($this->findOwnedAccount($id), $request->afterId, $request->beforeId);

        return $this->json(null, 204);
    }

    /**
     * What deleting this account would affect, for the confirmation dialog.
     */
    /**
     * The bank's balance at the end of a day: the account is marked as
     * checked when it matches, else 409 (`reconciliation_difference`) unless
     * the difference is to be recorded (`settle`). See AccountReconciliation.
     */
    #[Route('/{id}/reconcile', name: 'api_accounts_reconcile', methods: ['POST'], requirements: ['id' => '[0-9a-fA-F-]{36}'])]
    public function reconcile(string $id, #[MapRequestPayload] ReconcileAccountRequest $request): JsonResponse
    {
        $account = $this->findOwnedAccount($id);
        $result = $this->accountReconciliation->reconcile($account, $request);

        return $this->json([
            'difference' => $result['difference'],
            'transactionId' => $result['transaction']?->getId()?->toRfc4122(),
            'account' => $this->toResponse($account),
        ]);
    }

    #[Route('/{id}/deletion-preview', name: 'api_accounts_deletion_preview', methods: ['GET'], requirements: ['id' => '[0-9a-fA-F-]{36}'])]
    public function deletionPreview(string $id): JsonResponse
    {
        return $this->json($this->accountDeletionService->preview($this->findOwnedAccount($id)));
    }

    /**
     * Marks the account as deleted. If it has transactions, the caller must
     * say what happens to them: `?transferTo=<account id>` or
     * `?deleteTransactions=1`; otherwise 409.
     */
    #[Route('/{id}', name: 'api_accounts_delete', methods: ['DELETE'], requirements: ['id' => '[0-9a-fA-F-]{36}'])]
    public function delete(string $id, #[MapQueryString] DeleteAccountQuery $query = new DeleteAccountQuery()): JsonResponse
    {
        $account = $this->findOwnedAccount($id);

        $this->accountDeletionService->delete($account, $query->transferTo, $query->deleteTransactions);

        return $this->json(null, 204);
    }

    /**
     * The day the balances are read at: `?on=Y-m-d` (the app sends the last
     * day of the selected period), never later than today in the user's
     * timezone; today when not given.
     */
    private function balanceDay(Request $request): \DateTimeImmutable
    {
        $on = $request->query->get('on');
        if ($on !== null) {
            return CalendarRange::balanceDay(CalendarRange::day((string) $on), $this->getCurrentUser());
        }

        return $this->today();
    }

    private function today(): \DateTimeImmutable
    {
        return CalendarRange::today($this->getCurrentUser());
    }

    private function toResponse(\App\Entity\Account $account, ?\DateTimeImmutable $on = null): AccountResponse
    {
        return $this->toResponseBatch([$account], $on)[0];
    }

    /**
     * @param \App\Entity\Account[] $accounts
     * @return AccountResponse[]
     */
    private function toResponseBatch(array $accounts, ?\DateTimeImmutable $on = null): array
    {
        $on ??= $this->today();
        $balances = $this->accountRepository->getBalancesOn($accounts, $on);
        $lastActivityDates = $this->accountRepository->getLastActivityDates($accounts);
        $investedSummaries = $this->openPositionService->investedSummaries($accounts, $on);
        $adjustments = $this->accountAdjustmentRepository->findByAccounts($accounts);

        return array_map(function (\App\Entity\Account $account) use ($balances, $lastActivityDates, $investedSummaries, $adjustments, $on) {
            $id = (string) $account->getId();
            $invested = $investedSummaries[$id] ?? null;

            return AccountResponse::fromEntity(
                $account,
                $balances[$id] ?? '0.0000',
                $lastActivityDates[$id] ?? null,
                $invested['investedValue'] ?? null,
                $invested['gainAmount'] ?? null,
                $invested['gainPercent'] ?? null,
                $invested['estimatedTax'] ?? null,
                $adjustments[$id] ?? [],
                $on,
            );
        }, $accounts);
    }

    private function findOwnedAccount(string $id): \App\Entity\Account
    {
        $account = $this->accountRepository->findOneByUserAndId($this->getCurrentUser(), $id);

        if ($account === null) {
            throw ApiException::notFound(ErrorCode::AccountNotFound);
        }

        return $account;
    }
}
