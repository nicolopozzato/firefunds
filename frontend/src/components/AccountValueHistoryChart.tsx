import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import ChartCard from '@/components/charts/ChartCard'
import SeriesLegend from '@/components/charts/SeriesLegend'
import { moneyTick, toggleIn } from '@/lib/chart-format'
import { formatMoney } from '@/lib/utils'
import type { AccountValueHistoryPoint } from '@/types/account'

interface AccountValueHistoryChartProps {
  title: string
  points: AccountValueHistoryPoint[]
  currency?: string | null
}

const KEYS = ['total', 'invested', 'available'] as const

/** An investment account day by day: its cash, what it holds, and the two together; days to come dashed. */
export default function AccountValueHistoryChart({ title, points, currency }: AccountValueHistoryChartProps) {
  const { t } = useTranslation()
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const labels = { available: t('accountDetail.available'), invested: t('accountDetail.investments'), total: t('accountDetail.total') }
  const colors = { total: 'hsl(var(--foreground))', invested: 'hsl(var(--series-1))', available: 'hsl(var(--series-2))' }
  const days = useMemo(() => points.map((point) => point.date), [points])
  const all = useMemo(
    () => KEYS.map((key) => ({ id: key, label: labels[key], color: colors[key], points: points.map((point) => ({ date: point.date, value: point[key] })) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [points, t]
  )
  const series = all.filter((line) => !hidden.has(line.id))

  return (
    <ChartCard title={title} days={days} series={series} formatValue={(value) => formatMoney(value, currency ?? null)} formatTick={moneyTick(currency)} dashFuture>
      <SeriesLegend entries={all} hidden={hidden} onToggle={(id) => setHidden((current) => toggleIn(current, id, all.length))} columns={3} />
    </ChartCard>
  )
}
