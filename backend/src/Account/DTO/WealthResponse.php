<?php

namespace App\Account\DTO;

/** The net worth on a day, split by what the money is for. */
final readonly class WealthResponse
{
    /**
     * @param WealthGroupResponse[] $groups always the three, in this order: spend, setAside, invested
     */
    public function __construct(
        /** Y-m-d */
        public string $on,
        public ?string $currencySymbol,
        public string $total,
        public array $groups,
    ) {
    }
}
