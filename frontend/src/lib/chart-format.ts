import { formatMoney, formatWholeMoney } from '@/lib/utils'

/** Money on a value axis: no decimals for whole ticks, so they stay short on phones. */
export function moneyTick(currency: string | null | undefined) {
  return (value: number) => (Number.isInteger(value) ? formatWholeMoney(value, currency) : formatMoney(value, currency ?? null))
}

/** Turns one entry of a set on or off; never all of them off. */
export function toggleIn(current: Set<string>, id: string, total: number): Set<string> {
  const next = new Set(current)
  if (next.has(id)) next.delete(id)
  else if (next.size < total - 1) next.add(id)
  return next
}
