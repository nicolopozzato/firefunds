<?php

namespace App\Tests\Functional\Controller;

use App\Entity\Account;
use App\Entity\InvestmentInstrument;
use App\Entity\InvestmentPrice;
use App\Entity\InvestmentTransaction;
use App\Entity\InvestmentTransactionType;
use App\Entity\User;
use App\Tests\Functional\WebTestCaseBase;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;

/**
 * The net worth split by what the money is for: current accounts and the
 * brokers' free cash to spend, deposits and money-market funds set aside,
 * the rest invested; the three add up to the net worth.
 */
class WealthTest extends WebTestCaseBase
{
    private KernelBrowser $client;
    private User $user;

    protected function setUp(): void
    {
        $this->client = static::createClient();
        $this->user = static::createUser();
        static::authenticate($this->client, $this->user);
    }

    public function testTheNetWorthInThreeGroups(): void
    {
        $this->account('Current', 'checking', '1000');
        $this->account('Savings', 'deposit', '5000');
        $brokerId = $this->account('Broker', 'investment', '3100');

        $equity = $this->request('POST', '/api/investment-instruments', ['name' => 'World ETF', 'type' => 'etf', 'assetClass' => 'equity', 'currencyCode' => 'EUR']);
        $this->assertSame('equity', $equity['assetClass']);
        $moneyMarket = $this->request('POST', '/api/investment-instruments', ['name' => 'Overnight', 'type' => 'etf', 'assetClass' => 'money_market', 'currencyCode' => 'EUR']);

        $entityManager = static::getContainer()->get(EntityManagerInterface::class);
        $broker = $entityManager->find(Account::class, $brokerId);
        $bought = new \DateTimeImmutable('-10 days');
        foreach ([[$equity['id'], '10', '100', '110'], [$moneyMarket['id'], '20', '100', '101']] as [$id, $units, $price, $now]) {
            $instrument = $entityManager->find(InvestmentInstrument::class, $id);
            $entityManager->persist(new InvestmentTransaction($broker->getUser(), $broker, $instrument, InvestmentTransactionType::Buy, $units, $price, $bought->setTime(10, 0)));
            $entityManager->persist(new InvestmentPrice($instrument, $bought->setTime(0, 0), $price));
            $entityManager->persist(new InvestmentPrice($instrument, new \DateTimeImmutable('-2 days midnight'), $now));
        }
        $entityManager->flush();

        $wealth = $this->request('GET', '/api/wealth');
        $groups = array_column($wealth['groups'], null, 'key');

        // Broker: 3100 - 1000 - 2000 = 100 of free cash.
        $this->assertSame(['spend', 'setAside', 'invested'], array_keys($groups));
        $this->assertSame('1100.0000', $groups['spend']['total']);
        $this->assertSame('7020.0000', $groups['setAside']['total'], 'the deposit and 20 x 101');
        $this->assertSame('1100.0000', $groups['invested']['total'], '10 x 110');
        $this->assertSame('9220.0000', $wealth['total']);
        $this->assertSame(['Savings', 'Overnight'], array_column($groups['setAside']['items'], 'name'));
        $this->assertSame('deposit', $groups['setAside']['items'][0]['kind']);

        $dashboard = $this->request('GET', '/api/dashboard');
        $this->assertSame($wealth['total'], $dashboard['summary']['netWorthEnd'], 'the same net worth as the Home');
    }

    public function testAnInstrumentWithNoClassIsInvested(): void
    {
        $this->assertNull($this->request('POST', '/api/investment-instruments', ['name' => 'Fund', 'type' => 'fund', 'currencyCode' => 'EUR'])['assetClass']);
        $wealth = $this->request('GET', '/api/wealth');
        $this->assertSame('0.0000', $wealth['total']);
        $this->assertCount(3, $wealth['groups']);
    }

    public function testACurrentAccountBecomesADepositAndAnInvestmentOneStays(): void
    {
        $current = $this->account('Bank', 'checking', '500');
        $broker = $this->account('Broker', 'investment', '200');

        $this->request('PUT', "/api/accounts/{$current}", ['name' => 'Bank', 'currencyCode' => 'EUR', 'assetKind' => 'deposit', 'openingBalance' => '500', 'openingBalanceDate' => (new \DateTimeImmutable('-30 days'))->format('Y-m-d')]);
        $this->assertResponseIsSuccessful();
        $this->request('PUT', "/api/accounts/{$broker}", ['name' => 'Broker', 'currencyCode' => 'EUR', 'assetKind' => 'checking']);
        $this->assertResponseIsSuccessful();

        $this->assertSame('deposit', $this->request('GET', "/api/accounts/{$current}")['assetKind']);
        $this->assertSame('investment', $this->request('GET', "/api/accounts/{$broker}")['assetKind']);
        $groups = array_column($this->request('GET', '/api/wealth')['groups'], null, 'key');
        $this->assertSame('500.0000', $groups['setAside']['total']);
    }

    private function account(string $name, string $kind, string $opening): string
    {
        return $this->request('POST', '/api/accounts/asset', [
            'type' => 'asset', 'name' => $name, 'currencyCode' => 'EUR', 'assetKind' => $kind,
            'openingBalance' => $opening, 'openingBalanceDate' => (new \DateTimeImmutable('-30 days'))->format('Y-m-d'),
        ])['id'];
    }

    private function request(string $method, string $uri, ?array $body = null): array
    {
        $this->client->request($method, $uri, [], [], ['CONTENT_TYPE' => 'application/json'], null === $body ? null : (string) json_encode($body));

        return json_decode((string) $this->client->getResponse()->getContent(), true) ?? [];
    }
}
