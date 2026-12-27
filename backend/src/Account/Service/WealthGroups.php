<?php

namespace App\Account\Service;

use App\Account\DTO\WealthGroupResponse;
use App\Account\DTO\WealthItemResponse;
use App\Account\DTO\WealthResponse;
use App\Entity\AssetAccountKind;
use App\Entity\InvestmentAssetClass;
use App\Entity\User;
use App\Repository\CurrencyRepository;
use App\Repository\InvestmentInstrumentRepository;

/**
 * The net worth split by what the money is for:
 * - to spend: the cash of current accounts and the free cash on brokers;
 * - set aside: deposit accounts and money-market instruments (XEON), which
 *   earn a rate rather than follow a market;
 * - invested: every other instrument (an instrument with no class too).
 * The three add up to the net worth of the day (AssetValues::netWorthOn),
 * each amount in the user's currency. A fixed number of queries.
 */
class WealthGroups
{
    public function __construct(
        private readonly AssetValueHistory $assetValueHistory,
        private readonly InvestmentInstrumentRepository $instrumentRepository,
        private readonly CurrencyRepository $currencies,
    ) {
    }

    public function forUser(User $user, \DateTimeImmutable $day): WealthResponse
    {
        $values = $this->assetValueHistory->forUser($user, $day, $day);
        $on = $day->format('Y-m-d');

        $groups = ['spend' => [], 'setAside' => [], 'invested' => []];
        foreach ($values->accounts as $account) {
            $id = $account->getId()->toRfc4122();
            $cash = $values->inUserCurrency($values->cashOn($id, $on), $values->currencyByAccount[$id] ?? null, $on);
            if (bccomp($cash, '0', 4) === 0) {
                continue;
            }
            $kind = $account->getAssetKind();
            $groups[$kind === AssetAccountKind::Deposit ? 'setAside' : 'spend'][] = new WealthItemResponse('account', $id, $account->getName(), $cash, $kind?->value);
        }

        $instruments = [];
        foreach ($this->instrumentRepository->findBy(['user' => $user]) as $instrument) {
            $instruments[$instrument->getId()->toRfc4122()] = $instrument;
        }
        foreach ($values->valueByInstrument as $id => $byDay) {
            $value = bcadd($byDay[$on] ?? '0', '0', 4);
            $instrument = $instruments[$id] ?? null;
            if ($instrument === null || bccomp($value, '0', 4) === 0) {
                continue;
            }
            $class = $instrument->getAssetClass();
            $groups[$class === InvestmentAssetClass::MoneyMarket ? 'setAside' : 'invested'][] = new WealthItemResponse('instrument', $id, $instrument->getName(), $value, $class?->value);
        }

        $total = '0.0000';
        $responses = [];
        foreach ($groups as $key => $items) {
            usort($items, static fn (WealthItemResponse $a, WealthItemResponse $b) => bccomp($b->value, $a->value, 4));
            $sum = array_reduce($items, static fn (string $carry, WealthItemResponse $item) => bcadd($carry, $item->value, 4), '0.0000');
            $total = bcadd($total, $sum, 4);
            $responses[] = new WealthGroupResponse($key, $sum, $items);
        }

        return new WealthResponse($on, $this->currencies->symbolOf($user->getCurrency()), $total, $responses);
    }
}
