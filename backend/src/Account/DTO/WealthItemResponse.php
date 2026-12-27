<?php

namespace App\Account\DTO;

/** One account's cash or one instrument's value inside a group of the net worth, in the user's currency. */
final readonly class WealthItemResponse
{
    public function __construct(
        /** account | instrument */
        public string $type,
        public string $id,
        public string $name,
        public string $value,
        /** An account's kind (checking, investment, deposit) or an instrument's class (null when not said). */
        public ?string $kind,
    ) {
    }
}
