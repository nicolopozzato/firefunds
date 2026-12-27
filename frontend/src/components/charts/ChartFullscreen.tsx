import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { format, parseISO, subMonths } from 'date-fns'
import { it, enUS } from 'date-fns/locale'
import { X } from 'lucide-react'
import TimeChart, { type TimeSeries } from '@/components/charts/TimeChart'
import { Button } from '@/components/ui/button'
import SegmentedControl from '@/components/ui/segmented-control'
import { useBackToClose } from '@/hooks/use-back-to-close'
import { cn, formatPercent } from '@/lib/utils'

export interface ChartFullscreenProps {
  open: boolean
  onClose: () => void
  title: string
  days: string[]
  series: TimeSeries[]
  formatValue: (value: number) => string
  formatTick?: (value: number) => string
  baseline?: number
  dashFuture?: boolean
}

const sign = (value: number) => (value > 0 ? '+' : value < 0 ? '−' : '')

type Range = '1m' | '3m' | '6m' | '1y' | 'all'
const MONTHS: Record<Exclude<Range, 'all'>, number> = { '1m': 1, '3m': 3, '6m': 6, '1y': 12 }

/**
 * A chart on the whole screen (turn the phone for more room): the figure of
 * the day under the finger on top, quick ranges, and zoom by pinching
 * (touch) or dragging across (mouse). Back closes it.
 */
export default function ChartFullscreen({ open, onClose, title, days, series, formatValue, formatTick, baseline, dashFuture }: ChartFullscreenProps) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language === 'it' ? it : enUS
  const last = Math.max(days.length - 1, 0)
  const [window, setWindow] = useState<[number, number]>([0, last])
  const [active, setActive] = useState<number | null>(null)
  useBackToClose(open, onClose)

  useEffect(() => {
    if (open) setWindow([0, last])
  }, [open, last])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [open, onClose])

  // Quick ranges counted back from the last day, only those shorter than the data.
  const ranges = useMemo(() => {
    if (days.length === 0) return []
    const lastDay = parseISO(days[last])
    const entries = (Object.keys(MONTHS) as Exclude<Range, 'all'>[]).flatMap((range) => {
      const from = format(subMonths(lastDay, MONTHS[range]), 'yyyy-MM-dd')
      const index = days.findIndex((day) => day >= from)
      return index > 0 ? [{ range, window: [index, last] as [number, number] }] : []
    })
    return [...entries, { range: 'all' as Range, window: [0, last] as [number, number] }]
  }, [days, last])
  const current = ranges.find((entry) => entry.window[0] === window[0] && entry.window[1] === window[1])?.range

  if (!open) return null

  // The figure: the day under the finger, else the last day shown; how it moved since the first day shown.
  const shownIndex = active ?? window[1]
  const values = series.map((line) => {
    const byDay = new Map(line.points.map((point) => [point.date, Number(point.value)]))
    const at = (index: number) => {
      for (let i = index; i >= window[0]; i--) {
        const value = byDay.get(days[i])
        if (value !== undefined) return value
      }
      return undefined
    }
    let first: number | undefined
    for (let i = window[0]; i <= window[1] && first === undefined; i++) first = byDay.get(days[i])
    return { line, value: at(shownIndex), first }
  })
  const single = values.length === 1 ? values[0] : null
  const change = single && single.value !== undefined && single.first !== undefined ? single.value - single.first : null

  return createPortal(
    <div className="fixed inset-0 z-[60] flex flex-col bg-background pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)]" role="dialog" aria-modal aria-label={title}>
      <div className="flex items-start gap-3 px-4 pb-2 pt-3">
        <div className="min-w-0 flex-1">
          <p className="stat-label truncate">{title}</p>
          {single ? (
            <>
              <p className="figure-lg">{single.value !== undefined ? formatValue(single.value) : '—'}</p>
              <p className="text-sm text-muted-foreground">
                {days[shownIndex] && format(parseISO(days[shownIndex]), 'd MMMM yyyy', { locale })}
                {change !== null && single.first ? (
                  <span className={cn('ml-2 font-medium', change > 0 && 'text-positive', change < 0 && 'text-negative')}>
                    {sign(change)}
                    {formatValue(Math.abs(change))} ({sign(change)}
                    {formatPercent(Math.abs((change / single.first) * 100))})
                  </span>
                ) : null}
              </p>
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">{days[shownIndex] && format(parseISO(days[shownIndex]), 'd MMMM yyyy', { locale })}</p>
              <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                {values.map(({ line, value }) => (
                  <li key={line.id} className="flex items-center gap-1.5 text-sm">
                    <span className="h-0.5 w-3 rounded-full" style={{ backgroundColor: line.color }} aria-hidden />
                    <span className="font-semibold tabular-nums">{value !== undefined ? formatValue(value) : '—'}</span>
                    <span className="text-muted-foreground">{line.label}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label={t('common.close')} onClick={onClose}>
          <X className="h-5 w-5" />
        </Button>
      </div>

      <div className="min-h-0 flex-1 px-2">
        <TimeChart
          days={days}
          series={series}
          formatValue={formatValue}
          formatTick={formatTick}
          baseline={baseline}
          dashFuture={dashFuture}
          height="fill"
          window={window}
          onZoom={setWindow}
          onActive={setActive}
          label={title}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        {/* "All" alone only once zoomed in: the way back. */}
        {ranges.length > 1 || current !== 'all' ? (
          <SegmentedControl
            label={t('charts.range')}
            value={current ?? ('' as Range)}
            onChange={(range) => setWindow(ranges.find((entry) => entry.range === range)!.window)}
            options={ranges.map((entry) => ({ value: entry.range, label: t(`charts.range_${entry.range}`) }))}
          />
        ) : (
          <span />
        )}
        <p className="text-xs text-muted-foreground">{t('charts.zoomHint')}</p>
      </div>
    </div>,
    document.body
  )
}
