<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261220183854 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'What an instrument\'s value follows (equity, bond, money market, other), for the net worth groups';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE investment_instrument ADD asset_class VARCHAR(20) DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE investment_instrument DROP asset_class');
    }
}
