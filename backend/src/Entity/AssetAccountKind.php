<?php

namespace App\Entity;

enum AssetAccountKind: string
{
    case Checking = 'checking';
    case Investment = 'investment';
    /** A savings deposit: money set aside, earning a rate; otherwise like a current account. */
    case Deposit = 'deposit';
}
