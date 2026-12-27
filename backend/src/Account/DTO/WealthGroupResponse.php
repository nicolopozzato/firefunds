<?php

namespace App\Account\DTO;

final readonly class WealthGroupResponse
{
    /**
     * @param WealthItemResponse[] $items what makes it up, largest first
     */
    public function __construct(
        /** spend | setAside | invested */
        public string $key,
        public string $total,
        public array $items,
    ) {
    }
}
