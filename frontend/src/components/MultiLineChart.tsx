import { useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Maximize2 } from 'lucide-react'
import ChartFullscreen from '@/components/charts/ChartFullscreen'
import SeriesLegend from '@/components/charts/SeriesLegend'
import TimeChart from '@/components/charts/TimeChart'
import { Button } from '@/components/ui/button'
import type { DatedValue } from '@/types/dashboard'

export interface LineSeries {
  id: string
  label: string
  color: string
  /** May start later than the first day (e.g. no price yet): the line starts there. */
  points: DatedValue[]
  /** Shown on the right of the series' legend entry. */
  detail?: ReactNode
}

interface MultiLineChartProps {
  /** For the full-screen view and screen readers. */
  title: string
  /** Every day of the x axis, Y-m-d, oldest first. */
  days: string[]
  series: LineSeries[]
  formatValue: (value: number) => string
  formatTick?: (value: number) => string
  emptyLabel?: string
  height?: number
  /** Draws a solid line at this value, e.g. 0 for a performance in percent. */
  baseline?: number
  /** Columns of the legend on wide screens (one on phones; 3 drops to 2 on tablets). */
  legendColumns?: 1 | 2 | 3
}

/**
 * Several series over the same days, one axis. Tapping a legend entry hides
 * or shows its line; the axis follows the lines shown. The corner button
 * opens it on the whole screen.
 */
export default function MultiLineChart({ title, days, series, formatValue, formatTick, emptyLabel, height = 300, baseline, legendColumns = 2 }: MultiLineChartProps) {
  const { t } = useTranslation()
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const [full, setFull] = useState(false)
  const shown = useMemo(() => series.filter((line) => !hidden.has(line.id)), [series, hidden])

  return (
    <div className="space-y-3">
      <div className="relative">
        <TimeChart days={days} series={shown} formatValue={formatValue} formatTick={formatTick} height={height} baseline={baseline} label={title} emptyLabel={emptyLabel} />
        {shown.some((line) => line.points.length > 0) && (
          <Button
            variant="ghost"
            size="icon"
            className="absolute -top-1 right-0 h-8 w-8 text-muted-foreground"
            aria-label={t('charts.fullscreen')}
            title={t('charts.fullscreen')}
            onClick={() => setFull(true)}
          >
            <Maximize2 className="h-4 w-4" />
          </Button>
        )}
      </div>
      {series.length > 0 && (
        <SeriesLegend
          entries={series}
          hidden={hidden}
          columns={legendColumns}
          onToggle={(id) =>
            setHidden((current) => {
              const next = new Set(current)
              if (next.has(id)) next.delete(id)
              else next.add(id)
              return next
            })
          }
        />
      )}
      <ChartFullscreen open={full} onClose={() => setFull(false)} title={title} days={days} series={shown} formatValue={formatValue} formatTick={formatTick} baseline={baseline} />
    </div>
  )
}
