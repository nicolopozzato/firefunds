import { useMemo } from 'react'
import ChartCard from '@/components/charts/ChartCard'
import { moneyTick } from '@/lib/chart-format'
import { formatMoney } from '@/lib/utils'
import type { BalancePoint } from '@/types/account'

interface BalanceLineChartProps {
  title: string
  points: BalancePoint[]
  currency?: string | null
}

/** One amount day by day (an account's balance, an instrument's price), in ink with a tint under it. */
export default function BalanceLineChart({ title, points, currency }: BalanceLineChartProps) {
  const days = useMemo(() => points.map((point) => point.date), [points])
  const series = useMemo(
    () => [{ id: 'value', label: title, color: 'hsl(var(--foreground))', area: true, points: points.map((point) => ({ date: point.date, value: point.balance })) }],
    [points, title]
  )
  return <ChartCard title={title} days={days} series={series} formatValue={(value) => formatMoney(value, currency ?? null)} formatTick={moneyTick(currency)} />
}
