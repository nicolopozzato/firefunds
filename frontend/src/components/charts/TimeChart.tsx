import { useEffect, useId, useMemo, useRef, useState, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { format, isSameDay, parseISO } from 'date-fns'
import { it, enUS } from 'date-fns/locale'
import { axisLeft, niceTicks, smoothPath, todayLabelAnchor, useContainerWidth } from '@/lib/chart'
import type { DatedValue } from '@/types/dashboard'

export interface TimeSeries {
  id: string
  label: string
  color: string
  /** May start later than the first day (no price yet): the line starts there. */
  points: DatedValue[]
  /** A faint tint under the line: for a single series. */
  area?: boolean
}

interface TimeChartProps {
  /** Every day of the x axis, Y-m-d, oldest first. */
  days: string[]
  series: TimeSeries[]
  formatValue: (value: number) => string
  formatTick?: (value: number) => string
  /** Pixels, or 'fill' to take the parent's height (full screen). */
  height?: number | 'fill'
  /** No axes and no grid: a line under a page's leading figure. */
  compact?: boolean
  /** A solid line at this value, e.g. 0 for a change in percent. */
  baseline?: number
  /** Days after today drawn dashed: a projection, not a fact. */
  dashFuture?: boolean
  /** The days shown, as indexes into `days` (both included): the whole range when left out. */
  window?: [number, number]
  /** The day under the finger or the pointer, for a figure outside the chart; no tooltip then. */
  onActive?: (index: number | null) => void
  /** Pinch (touch) and drag across (mouse) choose the days to show. */
  onZoom?: (window: [number, number]) => void
  label: string
  /** Instead of "no data". */
  emptyLabel?: string
}

const TODAY_COLOR = 'hsl(var(--muted-foreground))'

/**
 * A value over time, one or several lines on one axis. Hovering or sliding a
 * finger along it finds the nearest day: a hairline, a point on each line and
 * the values, in a tooltip or in the figure above (`onActive`). Every time
 * chart of the app is drawn by this one, so they behave the same.
 */
export default function TimeChart({
  days,
  series,
  formatValue,
  formatTick = formatValue,
  height = 280,
  compact = false,
  baseline,
  dashFuture = false,
  window: shown,
  onActive,
  onZoom,
  label,
  emptyLabel,
}: TimeChartProps) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language === 'it' ? it : enUS
  const clipId = useId()
  const [containerRef, width] = useContainerWidth<HTMLDivElement>(720)
  const [fillHeight, setFillHeight] = useState(0)
  const boxRef = useRef<HTMLDivElement | null>(null)
  const [active, setActiveState] = useState<number | null>(null)
  const [band, setBand] = useState<[number, number] | null>(null)
  const pointers = useRef(new Map<number, number>())
  const pinch = useRef<{ distance: number; window: [number, number]; center: number } | null>(null)
  const dragFrom = useRef<number | null>(null)

  const chartHeight = height === 'fill' ? Math.max(fillHeight, 160) : height
  const [start, end] = shown ?? [0, Math.max(days.length - 1, 0)]

  useEffect(() => {
    if (height !== 'fill' || !boxRef.current) return
    const element = boxRef.current
    const observer = new ResizeObserver(([entry]) => setFillHeight(entry.contentRect.height))
    observer.observe(element)
    return () => observer.disconnect()
  }, [height])

  const setActive = (index: number | null) => {
    setActiveState(index)
    onActive?.(index)
  }

  const chart = useMemo(() => {
    if (days.length === 0 || series.every((s) => s.points.length === 0)) return null
    const indexOf = new Map(days.map((day, index) => [day, index]))
    const lines = series.map((s) => {
      const byIndex = new Map<number, number>()
      for (const point of s.points) {
        const index = indexOf.get(point.date)
        if (index !== undefined) byIndex.set(index, Number(point.value))
      }
      return { ...s, byIndex }
    })

    // The axis follows what is shown: zooming in makes a small move visible.
    const values = lines.flatMap((line) => [...line.byIndex].filter(([index]) => index >= start && index <= end).map(([, value]) => value))
    if (values.length === 0) return null
    if (baseline !== undefined) values.push(baseline)
    const dataMin = Math.min(...values)
    const dataMax = Math.max(...values)
    const ticks = compact ? [] : niceTicks(dataMin, dataMax)
    const tickLabels = ticks.map(formatTick)
    const padding = compact ? { top: 6, right: 6, bottom: 6, left: 6 } : { top: 18, right: 12, bottom: 26, left: axisLeft(tickLabels, 44) }
    const min = compact ? dataMin : Math.min(dataMin, ticks[0])
    const max = compact ? dataMax : Math.max(dataMax, ticks[ticks.length - 1])
    const span = max - min || 1
    const innerWidth = Math.max(width - padding.left - padding.right, 1)
    const innerHeight = Math.max(chartHeight - padding.top - padding.bottom, 1)
    const xFor = (index: number) => padding.left + ((index - start) / Math.max(end - start, 1)) * innerWidth
    const yFor = (value: number) => (max === min && compact ? padding.top + innerHeight / 2 : padding.top + innerHeight - ((value - min) / span) * innerHeight)
    const todayIndex = days.findIndex((day) => isSameDay(parseISO(day), new Date()))

    const paths = lines.map((line) => {
      // One point beyond each edge, clipped, so the line runs to the border when zoomed.
      const indexes = [...line.byIndex.keys()].sort((a, b) => a - b)
      const first = Math.max(0, indexes.findIndex((index) => index >= start) - 1)
      let lastInside = -1
      indexes.forEach((index, position) => {
        if (index <= end) lastInside = position
      })
      const visible = indexes.slice(first, Math.min(indexes.length, lastInside + 2))
      const coords = visible.map((index) => ({ x: xFor(index), y: yFor(line.byIndex.get(index)!) }))
      const split = dashFuture && todayIndex >= 0 ? visible.findIndex((index) => index > todayIndex) : -1
      const solid = split > 0 ? coords.slice(0, split) : split === 0 ? [] : coords
      const dashed = split > 0 ? coords.slice(split - 1) : split === 0 ? coords : []
      const path = solid.length > 0 ? smoothPath(solid) : ''
      const area =
        line.area && solid.length > 1 ? `${path} L ${solid[solid.length - 1].x} ${padding.top + innerHeight} L ${solid[0].x} ${padding.top + innerHeight} Z` : null
      return { ...line, path, dashedPath: dashed.length > 1 ? smoothPath(dashed) : '', area }
    })

    // Over a long period a line has a point every few days: the pointer snaps to the nearest one.
    const pointIndexes = [...new Set(lines.flatMap((line) => [...line.byIndex.keys()]))].filter((index) => index >= start && index <= end).sort((a, b) => a - b)
    const nearest = (x: number): number | null => {
      if (pointIndexes.length === 0) return null
      const target = start + ((x - padding.left) / innerWidth) * (end - start)
      let best = pointIndexes[0]
      for (const index of pointIndexes) if (Math.abs(index - target) < Math.abs(best - target)) best = index
      return best
    }
    const indexAt = (x: number) => Math.round(Math.min(end, Math.max(start, start + ((x - padding.left) / innerWidth) * (end - start))))

    return { lines: paths, ticks, tickLabels, padding, innerHeight, innerWidth, xFor, yFor, nearest, indexAt, todayX: todayIndex >= start && todayIndex <= end ? xFor(todayIndex) : null }
  }, [days, series, start, end, width, chartHeight, compact, baseline, dashFuture, formatTick])

  if (!chart) {
    return (
      <div ref={containerRef} className="flex items-center justify-center text-sm text-muted-foreground" style={{ height: height === 'fill' ? '100%' : height }}>
        {emptyLabel ?? t('charts.noData')}
      </div>
    )
  }

  const xOf = (event: PointerEvent<SVGSVGElement>) => event.clientX - event.currentTarget.getBoundingClientRect().left

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    pointers.current.set(event.pointerId, event.clientX)
    if (onZoom && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      const box = event.currentTarget.getBoundingClientRect()
      pinch.current = { distance: Math.max(Math.abs(a - b), 1), window: [start, end], center: chart.indexAt((a + b) / 2 - box.left) }
      setActive(null)
      return
    }
    if (onZoom && event.pointerType === 'mouse') dragFrom.current = chart.indexAt(xOf(event))
    setActive(chart.nearest(xOf(event)))
  }

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    if (pointers.current.has(event.pointerId)) pointers.current.set(event.pointerId, event.clientX)
    if (pinch.current && pointers.current.size === 2 && onZoom) {
      const [a, b] = [...pointers.current.values()]
      const ratio = Math.max(Math.abs(a - b), 1) / pinch.current.distance
      const [from, to] = pinch.current.window
      const span = Math.max(4, Math.round((to - from) / ratio))
      const center = pinch.current.center
      const left = Math.round(center - ((center - from) / Math.max(to - from, 1)) * span)
      const clampedLeft = Math.min(Math.max(0, left), Math.max(0, days.length - 1 - span))
      onZoom([clampedLeft, Math.min(days.length - 1, clampedLeft + span)])
      return
    }
    // A finger scrubs only while down; a mouse whenever it is over the chart.
    if (event.pointerType !== 'mouse' && !pointers.current.has(event.pointerId)) return
    setActive(chart.nearest(xOf(event)))
    if (dragFrom.current !== null) {
      const here = chart.indexAt(xOf(event))
      setBand(Math.abs(here - dragFrom.current) >= 2 ? [Math.min(here, dragFrom.current), Math.max(here, dragFrom.current)] : null)
    }
  }

  const onPointerUp = (event: PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(event.pointerId)
    if (pointers.current.size < 2) pinch.current = null
    if (band && onZoom) onZoom(band)
    setBand(null)
    dragFrom.current = null
    // Lifting the finger puts the figure back; with a tooltip the day stays to be read.
    if (event.pointerType !== 'mouse' && onActive) setActive(null)
  }

  const onPointerLeave = (event: PointerEvent<SVGSVGElement>) => {
    if (event.pointerType === 'mouse') {
      setActive(null)
      setBand(null)
      dragFrom.current = null
    }
  }

  const visibleDays = end - start + 1
  const dayFormat = visibleDays > 120 ? 'MMM yy' : 'd MMM'
  const fitting = Math.max(2, Math.floor(chart.innerWidth / (dayFormat === 'MMM yy' ? 60 : 48)))
  const labelEvery = Math.max(1, Math.ceil(visibleDays / Math.min(6, fitting)))
  const activeX = active !== null ? chart.xFor(active) : 0
  const activeValues =
    active !== null
      ? chart.lines.flatMap((line) => {
          const value = line.byIndex.get(active)
          return value === undefined ? [] : [{ line, value }]
        })
      : []
  const bottom = chart.padding.top + chart.innerHeight

  return (
    <div
      ref={(element) => {
        containerRef(element)
        boxRef.current = element
      }}
      className="relative w-full min-w-0 select-none"
      style={{ height: height === 'fill' ? '100%' : chartHeight }}
    >
      <svg
        viewBox={`0 0 ${width} ${chartHeight}`}
        // As wide as its box, never wider: the box's width is measured and drawn in.
        width="100%"
        height={chartHeight}
        className="block"
        role="img"
        aria-label={label}
        // A sideways slide stays with the chart, a vertical one scrolls the page; full screen keeps every gesture.
        style={{ touchAction: onZoom ? 'none' : 'pan-y' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={onPointerLeave}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={chart.padding.left} y={0} width={chart.innerWidth} height={chartHeight} />
          </clipPath>
          {chart.lines.map((line) =>
            line.area ? (
              <linearGradient key={line.id} id={`${clipId}-${line.id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={line.color} stopOpacity="0.16" />
                <stop offset="100%" stopColor={line.color} stopOpacity="0" />
              </linearGradient>
            ) : null
          )}
        </defs>

        {chart.ticks.map((tick, index) => (
          <g key={tick}>
            <line
              x1={chart.padding.left}
              x2={width - chart.padding.right}
              y1={chart.yFor(tick)}
              y2={chart.yFor(tick)}
              stroke="hsl(var(--border))"
              strokeWidth={1}
              strokeDasharray={tick === baseline ? undefined : '2 4'}
            />
            <text x={chart.padding.left - 8} y={chart.yFor(tick)} dy="0.32em" fontSize={10} textAnchor="end" fill="hsl(var(--muted-foreground))">
              {chart.tickLabels[index]}
            </text>
          </g>
        ))}

        {band && (
          <rect x={chart.xFor(band[0])} y={chart.padding.top} width={chart.xFor(band[1]) - chart.xFor(band[0])} height={chart.innerHeight} fill="hsl(var(--foreground) / 0.08)" />
        )}

        {!compact && chart.todayX !== null && (
          <g>
            <line x1={chart.todayX} x2={chart.todayX} y1={chart.padding.top} y2={bottom} stroke={TODAY_COLOR} strokeWidth={1} strokeDasharray="3 3" />
            <text x={chart.todayX} y={chart.padding.top - 6} fontSize={10} textAnchor={todayLabelAnchor(chart.todayX, width)} fill={TODAY_COLOR}>
              {t('charts.today')}
            </text>
          </g>
        )}

        <g clipPath={`url(#${clipId})`}>
          {chart.lines.map((line) => (
            <g key={line.id}>
              {line.area && <path d={line.area} fill={`url(#${clipId}-${line.id})`} className="chart-appear" />}
              {line.path && <path pathLength={1} className="chart-line" d={line.path} fill="none" stroke={line.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}
              {line.dashedPath && <path d={line.dashedPath} fill="none" stroke={line.color} strokeWidth={2} strokeDasharray="4 4" strokeLinecap="round" opacity={0.7} />}
            </g>
          ))}
        </g>

        {active !== null && (
          <g className="pointer-events-none">
            <line x1={activeX} x2={activeX} y1={compact ? 0 : chart.padding.top} y2={compact ? chartHeight : bottom} stroke="hsl(var(--foreground) / 0.35)" strokeWidth={1} />
            {activeValues.map(({ line, value }) => (
              <circle key={line.id} cx={activeX} cy={chart.yFor(value)} r={4.5} fill={line.color} stroke="hsl(var(--background))" strokeWidth={2} />
            ))}
          </g>
        )}

        {!compact &&
          days.map((day, index) =>
            index >= start && index <= end && (index - start) % labelEvery === 0 ? (
              <text key={day} x={chart.xFor(index)} y={chartHeight - 7} fontSize={10} textAnchor="middle" fill="hsl(var(--muted-foreground))">
                {format(parseISO(day), dayFormat, { locale })}
              </text>
            ) : null
          )}
      </svg>

      {!onActive && active !== null && activeValues.length > 0 && (
        <div
          className="pointer-events-none absolute top-1 z-10 flex flex-col gap-0.5 chart-tooltip"
          style={{ left: activeX, transform: activeX > width / 2 ? 'translateX(calc(-100% - 12px))' : 'translateX(12px)' }}
        >
          <span className="whitespace-nowrap text-xs text-muted-foreground">{format(parseISO(days[active]), 'd MMMM yyyy', { locale })}</span>
          {[...activeValues]
            .sort((a, b) => b.value - a.value)
            .map(({ line, value }) => (
              <span key={line.id} className="flex items-center gap-1.5 whitespace-nowrap text-xs">
                {activeValues.length > 1 && <span className="h-0.5 w-3 shrink-0 rounded-full" style={{ backgroundColor: line.color }} />}
                <span className="font-semibold tabular-nums text-foreground">{formatValue(value)}</span>
                {activeValues.length > 1 && <span className="text-muted-foreground">{line.label}</span>}
              </span>
            ))}
        </div>
      )}
    </div>
  )
}
