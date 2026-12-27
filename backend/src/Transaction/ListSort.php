<?php

declare(strict_types=1);

namespace App\Transaction;

use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;

/**
 * How a list of transactions is ordered (`?sort=`): by day, newest first by
 * default, or by amount (as listed: a trade's total with its costs). Rows
 * with the same day or amount follow the day, newest first.
 */
enum ListSort: string
{
    case DateDesc = 'date_desc';
    case DateAsc = 'date_asc';
    case AmountDesc = 'amount_desc';
    case AmountAsc = 'amount_asc';

    public static function fromRequest(Request $request): self
    {
        $value = $request->query->get('sort');
        if ($value === null || $value === '') {
            return self::DateDesc;
        }

        return self::tryFrom((string) $value) ?? throw new BadRequestHttpException('Invalid sort.');
    }

    /** SQL ORDER BY over columns named occurred_at, sort_amount and id. */
    public function sql(): string
    {
        return match ($this) {
            self::DateDesc => 'occurred_at DESC, id DESC',
            self::DateAsc => 'occurred_at ASC, id ASC',
            self::AmountDesc => 'sort_amount DESC, occurred_at DESC, id DESC',
            self::AmountAsc => 'sort_amount ASC, occurred_at DESC, id DESC',
        };
    }
}
