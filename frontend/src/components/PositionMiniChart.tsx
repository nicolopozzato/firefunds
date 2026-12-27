import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import ChartCard from '@/components/charts/ChartCard'
import SeriesLegend from '@/components/charts/SeriesLegend'
import TimeChart from '@/components/charts/TimeChart'
import { moneyTick, toggleIn } from '@/lib/chart-format'
import { formatMoney } from '@/lib/utils'
import type { PositionHistoryPoint } from '@/types/investment'

interface PositionMiniChartProps {
  history: PositionHistoryPoint[]
  currency?: string | null
  /** In pixels: the compact default fits a position card. */
  height?: number
  /** In its own box with this title and the full-screen button (a whole portfolio). */
  title?: string
}

/** What a position (or a whole portfolio) is worth against what was put in, day by day. */
export default function PositionMiniChart({ history, currency, height = 176, title }: PositionMiniChartProps) {
  const { t } = useTranslation()
  const [hidden, setHidden] = useState<Set<string>>(new Set())

  // Days before the position was opened are all zeros: they'd only flatten the chart against the axis.
  const points = useMemo(() => {
    const firstHeld = history.findIndex((point) => Number(point.value) !== 0 || Number(point.costBasis) !== 0)
    return firstHeld < 0 ? [] : history.slice(firstHeld)
  }, [history])
  const days = useMemo(() => points.map((point) => point.date), [points])
  const all = useMemo(
    () => [
      { id: 'value', label: t('accountDetail.positionValue'), color: 'hsl(var(--foreground))', area: true, points: points.map((point) => ({ date: point.date, value: point.value })) },
      { id: 'costBasis', label: t('accountDetail.positionCostBasis'), color: 'hsl(var(--series-1))', points: points.map((point) => ({ date: point.date, value: point.costBasis })) },
    ],
    [points, t]
  )
  const series = all.filter((line) => !hidden.has(line.id))
  const legend = <SeriesLegend entries={all} hidden={hidden} onToggle={(id) => setHidden((current) => toggleIn(current, id, all.length))} />
  const formatValue = (value: number) => formatMoney(value, currency ?? null)

  if (title) {
    return (
      <ChartCard title={title} days={days} series={series} formatValue={formatValue} formatTick={moneyTick(currency)} height={height}>
        {legend}
      </ChartCard>
    )
  }
  return (
    <div className="space-y-2">
      <TimeChart days={days} series={series} formatValue={formatValue} formatTick={moneyTick(currency)} height={height} label={t('accountDetail.positionValue')} />
      {legend}
    </div>
  )
}
