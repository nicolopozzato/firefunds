<?php

namespace App\Tests\Functional\Controller;

use App\Entity\Account;
use App\Entity\AccountAdjustment;
use App\Entity\AccountType;
use App\Entity\AssetAccountKind;
use App\Entity\Category;
use App\Entity\InvestmentInstrument;
use App\Entity\InvestmentInstrumentType;
use App\Entity\InvestmentTransaction;
use App\Entity\InvestmentTransactionType;
use App\Entity\Tag;
use App\Entity\Transaction;
use App\Tests\Functional\WebTestCaseBase;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;

/**
 * GET /api/export/json: everything of the user's, and nobody else's.
 */
class DataExportTest extends WebTestCaseBase
{
    private KernelBrowser $client;

    protected function setUp(): void
    {
        $this->client = static::createClient();
        $user = static::createUser();
        static::authenticate($this->client, $user);
        $stranger = static::createUser();

        $em = static::getContainer()->get(EntityManagerInterface::class);
        $bank = new Account($user, AccountType::Asset, 'Banca');
        $bank->setAssetKind(AssetAccountKind::Checking);
        $bank->setOpeningBalance('100.0000');
        $bank->setOpeningBalanceDate(new \DateTimeImmutable('2026-01-01'));
        $broker = new Account($user, AccountType::Asset, 'Broker');
        $broker->setAssetKind(AssetAccountKind::Investment);
        $shop = new Account($user, AccountType::Expense, 'Esselunga');
        $food = new Category($user, 'Spesa');
        $holiday = new Tag($user, 'Vacanza');
        $instrument = new InvestmentInstrument($user, 'Vanguard FTSE All-World', InvestmentInstrumentType::Etf);
        $other = new Account($stranger, AccountType::Asset, 'Conto di un altro');
        foreach ([$bank, $broker, $shop, $food, $holiday, $instrument, $other] as $entity) {
            $em->persist($entity);
        }

        $groceries = new Transaction($user, $bank, $shop, new \DateTimeImmutable('2026-01-05 18:30'), '12.5000', 'EUR');
        $groceries->setDescription('Spesa, "settimana"');
        $groceries->setCategory($food);
        $groceries->addTag($holiday);
        $gift = new Transaction($user, null, $bank, new \DateTimeImmutable('2026-01-06 10:00'), '50.0000', 'EUR');
        $gift->setDescription('Regalo');
        $move = new Transaction($user, $bank, $broker, new \DateTimeImmutable('2026-01-07 09:00'), '30.0000', 'EUR');
        $move->setDescription('Al broker');
        $buy = new InvestmentTransaction($user, $broker, $instrument, InvestmentTransactionType::Buy, '1', '25.0000', new \DateTimeImmutable('2026-01-08 10:00'));
        $adjustment = new AccountAdjustment($bank, new \DateTimeImmutable('2026-01-10'), '-2.0000', 'Interessi negativi');
        $theirs = new Transaction($stranger, $other, null, new \DateTimeImmutable('2026-01-05 10:00'), '99.0000', 'EUR');
        foreach ([$groceries, $gift, $move, $buy, $adjustment, $theirs] as $entity) {
            $em->persist($entity);
        }
        $em->flush();
    }

    public function testJsonHasEverythingOfTheUserOnly(): void
    {
        $this->client->request('GET', '/api/export/json');
        $this->assertResponseIsSuccessful();
        $this->assertStringContainsString('attachment; filename=firefunds_', (string) $this->client->getResponse()->headers->get('Content-Disposition'));
        $data = json_decode((string) $this->client->getResponse()->getContent(), true);

        $this->assertSame('FireFunds', $data['app']);
        $this->assertSame(['Banca', 'Broker', 'Esselunga'], array_column($data['accounts'], 'name'));
        $this->assertSame([['date' => '2026-01-10', 'amount' => '-2.0000', 'description' => 'Interessi negativi']], $data['accounts'][0]['balanceAdjustments']);
        $this->assertSame(['Spesa, "settimana"', 'Regalo', 'Al broker'], array_column($data['transactions'], 'description'));
        $this->assertNull($data['transactions'][1]['sourceAccountId']);
        $this->assertSame([$data['tags'][0]['id']], $data['transactions'][0]['tagIds']);
        $this->assertSame($data['categories'][0]['id'], $data['transactions'][0]['categoryId']);
        $this->assertCount(1, $data['trades']);
        $this->assertSame('buy', $data['trades'][0]['type']);
        $this->assertSame('Vanguard FTSE All-World', $data['instruments'][0]['name']);
        $this->assertStringNotContainsString('Conto di un altro', (string) $this->client->getResponse()->getContent());
    }
}
