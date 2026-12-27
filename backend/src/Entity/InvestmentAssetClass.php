<?php

namespace App\Entity;

/**
 * What an instrument's value follows, as far as the user's net worth is
 * concerned: a money-market fund (XEON) is money set aside, earning a rate,
 * while shares and bonds follow a market. Set by the user; none = invested.
 */
enum InvestmentAssetClass: string
{
    case Equity = 'equity';
    case Bond = 'bond';
    case MoneyMarket = 'money_market';
    case Other = 'other';
}
