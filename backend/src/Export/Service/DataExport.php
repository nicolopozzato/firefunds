<?php

declare(strict_types=1);

namespace App\Export\Service;

use App\Entity\Account;
use App\Entity\AccountAdjustment;
use App\Entity\AccountType;
use App\Entity\Category;
use App\Entity\InvestmentInstrument;
use App\Entity\InvestmentPrice;
use App\Entity\InvestmentPriceSource;
use App\Entity\InvestmentTransaction;
use App\Entity\RecurringTransaction;
use App\Entity\Tag;
use App\Entity\Transaction;
use App\Entity\User;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * A user's own data, to keep or take elsewhere, as one JSON document:
 * accounts with their balance changes, categories, tags, instruments with
 * the prices the user entered, transactions, trades, recurring transactions
 * and preferences. Records refer to each other by id. Deleted rows are left out.
 */
final class DataExport
{
    public const string FORMAT_VERSION = '1';


    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        #[Autowire(env: 'APP_VERSION')]
        private readonly string $appVersion,
    ) {
    }

    /** @return array<string, mixed> */
    public function json(User $user, \DateTimeImmutable $now): array
    {
        $accounts = $this->accounts($user);
        $adjustments = $this->adjustments($accounts);
        $instruments = $this->all(InvestmentInstrument::class, $user, 'name');

        return [
            'app' => 'FireFunds',
            'formatVersion' => self::FORMAT_VERSION,
            'appVersion' => $this->appVersion,
            'exportedAt' => $now->setTimezone(new \DateTimeZone('UTC'))->format(\DATE_ATOM),
            'user' => [
                'firstName' => $user->getFirstName(),
                'lastName' => $user->getLastName(),
                'email' => $user->getEmail(),
                'currency' => $user->getCurrency(),
                'language' => $user->getLocale(),
                'timezone' => $user->getTimezone(),
                'numberFormat' => $user->getNumberFormat(),
            ],
            'accounts' => array_map(fn (Account $account) => $this->account($account, $adjustments[(string) $account->getId()] ?? []), $accounts),
            'categories' => array_map(static fn (Category $category) => [
                'id' => (string) $category->getId(),
                'name' => $category->getName(),
                'notes' => $category->getNotes(),
            ], $this->all(Category::class, $user, 'name')),
            'tags' => array_map(static fn (Tag $tag) => [
                'id' => (string) $tag->getId(),
                'name' => $tag->getName(),
                'notes' => $tag->getNotes(),
            ], $this->all(Tag::class, $user, 'name')),
            'instruments' => $this->instruments($instruments),
            'transactions' => array_map(fn (Transaction $transaction) => $this->transaction($transaction), $this->transactions($user)),
            'trades' => array_map(fn (InvestmentTransaction $trade) => $this->trade($trade), $this->all(InvestmentTransaction::class, $user, 'occurredAt')),
            'recurring' => array_map(fn (RecurringTransaction $recurring) => $this->recurring($recurring), $this->all(RecurringTransaction::class, $user, 'description')),
        ];
    }

    /**
     * @param array<AccountAdjustment> $adjustments
     * @return array<string, mixed>
     */
    private function account(Account $account, array $adjustments): array
    {
        return [
            'id' => (string) $account->getId(),
            'type' => $account->getType()->value,
            'kind' => $account->getAssetKind()?->value,
            'name' => $account->getName(),
            'currency' => $account->getCurrency()?->getCode(),
            'iban' => $account->getIban(),
            'bic' => $account->getBic(),
            'accountNumber' => $account->getAccountNumber(),
            'notes' => $account->getNotes(),
            'active' => $account->isActive(),
            'openingBalance' => $account->getType() === AccountType::Asset ? $account->getOpeningBalance() : null,
            'openingBalanceDate' => $account->getOpeningBalanceDate()?->format('Y-m-d'),
            'balanceAdjustments' => array_map(static fn (AccountAdjustment $adjustment) => [
                'date' => $adjustment->getDate()->format('Y-m-d'),
                'amount' => $adjustment->getAmount(),
                'description' => $adjustment->getDescription(),
            ], $adjustments),
        ];
    }

    /**
     * @param InvestmentInstrument[] $instruments
     * @return list<array<string, mixed>>
     */
    private function instruments(array $instruments): array
    {
        $prices = [];
        if ($instruments !== []) {
            /** @var InvestmentPrice[] $own */
            $own = $this->entityManager->createQuery(
                'SELECT p FROM '.InvestmentPrice::class.' p WHERE p.instrument IN (:instruments) AND p.source = :manual ORDER BY p.date ASC'
            )->setParameters(['instruments' => $instruments, 'manual' => InvestmentPriceSource::Manual])->getResult();
            foreach ($own as $price) {
                $prices[(string) $price->getInstrument()->getId()][] = ['date' => $price->getDate()->format('Y-m-d'), 'price' => $price->getPrice()];
            }
        }

        return array_values(array_map(static fn (InvestmentInstrument $instrument) => [
            'id' => (string) $instrument->getId(),
            'name' => $instrument->getName(),
            'type' => $instrument->getType()->value,
            'assetClass' => $instrument->getAssetClass()?->value,
            'currency' => $instrument->getCurrency(),
            'ticker' => $instrument->getTicker(),
            'quoteSymbol' => $instrument->getQuoteSymbol(),
            'isin' => $instrument->getIsin(),
            'capitalGainsTaxRate' => $instrument->getCapitalGainsTaxRate(),
            'ownPrices' => $prices[(string) $instrument->getId()] ?? [],
        ], $instruments));
    }

    /** @return array<string, mixed> */
    private function transaction(Transaction $transaction): array
    {
        return [
            'id' => (string) $transaction->getId(),
            'date' => $transaction->getOccurredAt()->format('Y-m-d\TH:i:s'),
            'timezone' => $transaction->getTimezone(),
            'description' => $transaction->getDescription(),
            'sourceAccountId' => $transaction->getSourceAccount() !== null ? (string) $transaction->getSourceAccount()->getId() : null,
            'destinationAccountId' => $transaction->getDestinationAccount() !== null ? (string) $transaction->getDestinationAccount()->getId() : null,
            'amount' => $transaction->getAmount(),
            'currency' => $transaction->getCurrency(),
            'destinationAmount' => $transaction->getDestinationAmount(),
            'foreignAmount' => $transaction->getForeignAmount(),
            'foreignCurrency' => $transaction->getForeignCurrency(),
            'categoryId' => $transaction->getCategory() !== null ? (string) $transaction->getCategory()->getId() : null,
            'tagIds' => array_map(static fn (Tag $tag) => (string) $tag->getId(), $transaction->getTags()->toArray()),
            'notes' => $transaction->getNotes(),
            'recurringId' => $transaction->getRecurring() !== null ? (string) $transaction->getRecurring()->getId() : null,
        ];
    }

    /** @return array<string, mixed> */
    private function trade(InvestmentTransaction $trade): array
    {
        return [
            'id' => (string) $trade->getId(),
            'date' => $trade->getOccurredAt()->format('Y-m-d\TH:i:s'),
            'timezone' => $trade->getTimezone(),
            'type' => $trade->getType()->value,
            'accountId' => (string) $trade->getAccount()->getId(),
            'instrumentId' => (string) $trade->getInstrument()->getId(),
            'quantity' => $trade->getQuantity(),
            'unitPrice' => $trade->getUnitPrice(),
            'amount' => $trade->getAmount(),
            'fees' => $trade->getFees(),
            'taxes' => $trade->getTaxes(),
            'description' => $trade->getDescription(),
            'notes' => $trade->getNotes(),
            'recurringId' => $trade->getRecurring() !== null ? (string) $trade->getRecurring()->getId() : null,
        ];
    }

    /** @return array<string, mixed> */
    private function recurring(RecurringTransaction $recurring): array
    {
        return [
            'id' => (string) $recurring->getId(),
            'description' => $recurring->getDescription(),
            'sourceAccountId' => $recurring->getSourceAccount() !== null ? (string) $recurring->getSourceAccount()->getId() : null,
            'destinationAccountId' => $recurring->getDestinationAccount() !== null ? (string) $recurring->getDestinationAccount()->getId() : null,
            'amount' => $recurring->getAmount(),
            'amountChanges' => $recurring->getAmountChanges(),
            'destinationAmount' => $recurring->getDestinationAmount(),
            'categoryId' => $recurring->getCategory() !== null ? (string) $recurring->getCategory()->getId() : null,
            'tagIds' => array_map(static fn (Tag $tag) => (string) $tag->getId(), $recurring->getTags()->toArray()),
            'notes' => $recurring->getNotes(),
            'instrumentId' => $recurring->getInstrument() !== null ? (string) $recurring->getInstrument()->getId() : null,
            'planMode' => $recurring->getPlanMode()?->value,
            'quantity' => $recurring->getQuantity(),
            'fees' => $recurring->getFees(),
            'schedule' => [
                'start' => $recurring->getStartDate()->format('Y-m-d'),
                'every' => $recurring->getInterval(),
                'unit' => $recurring->getUnit()->value,
                'monthDay' => $recurring->getMonthDay()->value,
                'weekendShift' => $recurring->getWeekendShift()->value,
                'months' => $recurring->getMonths(),
                'end' => $recurring->getEndDate()?->format('Y-m-d'),
                'count' => $recurring->getCount(),
                'time' => $recurring->getTime(),
                'timezone' => $recurring->getTimezone(),
            ],
            'mode' => $recurring->getMode()->value,
            'reminderDays' => $recurring->getReminderDays(),
            'estimateCount' => $recurring->getEstimateCount(),
            'paused' => $recurring->isPaused(),
        ];
    }

    /** @return Account[] */
    private function accounts(User $user): array
    {
        return $this->entityManager->createQuery(
            'SELECT a, c FROM '.Account::class.' a LEFT JOIN a.currency c WHERE a.user = :user ORDER BY a.type ASC, a.position ASC, a.name ASC'
        )->setParameter('user', $user)->getResult();
    }

    /**
     * @param Account[] $accounts
     * @return array<string, AccountAdjustment[]> by account id, oldest first
     */
    private function adjustments(array $accounts): array
    {
        if ($accounts === []) {
            return [];
        }
        $byAccount = [];
        /** @var AccountAdjustment[] $adjustments */
        $adjustments = $this->entityManager->createQuery(
            'SELECT j FROM '.AccountAdjustment::class.' j WHERE j.account IN (:accounts) ORDER BY j.date ASC'
        )->setParameter('accounts', array_values($accounts))->getResult();
        foreach ($adjustments as $adjustment) {
            $byAccount[(string) $adjustment->getAccount()->getId()][] = $adjustment;
        }

        return $byAccount;
    }

    /** @return Transaction[] oldest first, with their accounts, category and tags */
    private function transactions(User $user): array
    {
        return $this->entityManager->createQuery(
            'SELECT t, s, d, c, g FROM '.Transaction::class.' t LEFT JOIN t.sourceAccount s LEFT JOIN t.destinationAccount d
             LEFT JOIN t.category c LEFT JOIN t.tags g WHERE t.user = :user ORDER BY t.occurredAt ASC, t.id ASC'
        )->setParameter('user', $user)->getResult();
    }

    /**
     * @template T of object
     * @param class-string<T> $class
     * @return list<T>
     */
    private function all(string $class, User $user, string $orderBy): array
    {
        return $this->entityManager->getRepository($class)->findBy(['user' => $user], [$orderBy => 'ASC']);
    }
}
