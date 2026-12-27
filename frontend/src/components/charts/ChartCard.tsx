import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Maximize2 } from 'lucide-react'
import ChartFullscreen from '@/components/charts/ChartFullscreen'
import TimeChart, { type TimeSeries } from '@/components/charts/TimeChart'
import { Button } from '@/components/ui/button'

interface ChartCardProps {
  title: string
  days: string[]
  series: TimeSeries[]
  formatValue: (value: number) => string
  formatTick?: (value: number) => string
  height?: number
  baseline?: number
  dashFuture?: boolean
  /** Under the chart, e.g. a legend. */
  children?: ReactNode
  /** Beside the title, before the full-screen button. */
  actions?: ReactNode
}

/** A time chart in its box, with a button that opens it on the whole screen to read and zoom. */
export default function ChartCard({ title, days, series, formatValue, formatTick, height = 260, baseline, dashFuture, children, actions }: ChartCardProps) {
  const { t } = useTranslation()
  const [full, setFull] = useState(false)
  const hasData = days.length > 0 && series.some((line) => line.points.length > 0)

  return (
    <section className="list-group p-4 sm:p-5">
      <div className="mb-3 flex min-h-8 items-center justify-between gap-2">
        <h3 className="section-title truncate">{title}</h3>
        <div className="flex shrink-0 items-center gap-1">
          {actions}
          {hasData && (
            <Button variant="ghost" size="icon" className="-mr-2 h-8 w-8 text-muted-foreground" aria-label={t('charts.fullscreen')} title={t('charts.fullscreen')} onClick={() => setFull(true)}>
              <Maximize2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
      <TimeChart days={days} series={series} formatValue={formatValue} formatTick={formatTick} height={height} baseline={baseline} dashFuture={dashFuture} label={title} />
      {children && <div className="pt-3">{children}</div>}
      <ChartFullscreen
        open={full}
        onClose={() => setFull(false)}
        title={title}
        days={days}
        series={series}
        formatValue={formatValue}
        formatTick={formatTick}
        baseline={baseline}
        dashFuture={dashFuture}
      />
    </section>
  )
}
