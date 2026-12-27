<?php

namespace App\Tests\Functional\Controller;

use App\Entity\Account;
use App\Entity\AccountType;
use App\Entity\AssetAccountKind;
use App\Entity\InvestmentInstrument;
use App\Entity\InvestmentInstrumentType;
use App\Entity\InvestmentTransaction;
use App\Entity\InvestmentTransactionType;
use App\Entity\Transaction;
use App\Tests\Functional\WebTestCaseBase;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;

/**
 * GET /api/transactions?sort=… and /api/investment-transactions?sort=…: by
 * day (newest first by default, or oldest first) or by amount, on both the
 * plain lists and the list mixing trades and money transactions.
 */
class TransactionListSortTest extends WebTestCaseBase
{
    private KernelBrowser $client;

    protected function setUp(): void
    {
        $this->client = static::createClient();
        $user = static::createUser();
        static::authenticate($this->client, $user);

        $entityManager = static::getContainer()->get(EntityManagerInterface::class);
        $bank = new Account($user, AccountType::Asset, 'Banca');
        $bank->setAssetKind(AssetAccountKind::Checking);
        $broker = new Account($user, AccountType::Asset, 'Broker');
        $broker->setAssetKind(AssetAccountKind::Investment);
        $shop = new Account($user, AccountType::Expense, 'Negozio');
        $instrument = new InvestmentInstrument($user, 'Vanguard FTSE All-World', InvestmentInstrumentType::Etf);
        foreach ([$bank, $broker, $shop, $instrument] as $entity) {
            $entityManager->persist($entity);
        }

        foreach ([['Pane', '3.0000', '2026-01-05'], ['Divano', '900.0000', '2026-01-02'], ['Libro', '20.0000', '2026-01-08']] as [$description, $amount, $day]) {
            $transaction = new Transaction($user, $bank, $shop, new \DateTimeImmutable("{$day} 10:00"), $amount, 'EUR');
            $transaction->setDescription($description);
            $entityManager->persist($transaction);
        }
        // 2 × 100 + 1 of fees: 201 as listed.
        $buy = new InvestmentTransaction($user, $broker, $instrument, InvestmentTransactionType::Buy, '2', '100.0000', new \DateTimeImmutable('2026-01-06 10:00'));
        $buy->setDescription('ETF');
        $buy->setFees('1.0000');
        $small = new InvestmentTransaction($user, $broker, $instrument, InvestmentTransactionType::Buy, '1', '50.0000', new \DateTimeImmutable('2026-01-03 10:00'));
        $small->setDescription('ETF piccolo');
        $entityManager->persist($buy);
        $entityManager->persist($small);
        $entityManager->flush();
    }

    public function testPlainListByDay(): void
    {
        $this->assertSame(['Libro', 'Pane', 'Divano'], $this->descriptions('/api/transactions?kind=withdrawal'));
        $this->assertSame(['Divano', 'Pane', 'Libro'], $this->descriptions('/api/transactions?kind=withdrawal&sort=date_asc'));
    }

    public function testPlainListByAmount(): void
    {
        $this->assertSame(['Divano', 'Libro', 'Pane'], $this->descriptions('/api/transactions?kind=withdrawal&sort=amount_desc'));
        $this->assertSame(['Pane', 'Libro', 'Divano'], $this->descriptions('/api/transactions?kind=withdrawal&sort=amount_asc'));
    }

    public function testMixedListByAmountCountsATradeAsListed(): void
    {
        $this->assertSame(['Divano', 'ETF', 'ETF piccolo', 'Libro', 'Pane'], $this->descriptions('/api/transactions?kind=all&sort=amount_desc'));
        $this->assertSame(['Divano', 'ETF piccolo', 'Pane', 'ETF', 'Libro'], $this->descriptions('/api/transactions?kind=all&sort=date_asc'));
    }

    public function testTradesByAmount(): void
    {
        $this->assertSame(['ETF piccolo', 'ETF'], $this->descriptions('/api/investment-transactions?sort=amount_asc'));
        $this->assertSame(['ETF', 'ETF piccolo'], $this->descriptions('/api/investment-transactions?sort=date_desc'));
    }

    public function testAnUnknownSortIsRefused(): void
    {
        $this->client->request('GET', '/api/transactions?kind=all&sort=random');

        $this->assertResponseStatusCodeSame(400);
    }

    /** @return string[] */
    private function descriptions(string $url): array
    {
        $this->client->request('GET', $url.'&from=2026-01-01&to=2026-01-31');
        $this->assertResponseIsSuccessful();

        return array_column(json_decode((string) $this->client->getResponse()->getContent(), true)['items'], 'description');
    }
}
