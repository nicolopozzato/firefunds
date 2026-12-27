import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { defaultCurrencySymbol, formatMoney, formatPercent, formatWholeMoney } from '@/lib/utils'
import { OTHER_COLOR, SERIES_COLORS } from '@/lib/chart'
import type { DistributionEntry } from '@/types/transaction'

const MAX_SLICES = 7

interface Slice {
  id: string
  name: string | null
  value: number
  color: string
  startAngle: number
  endAngle: number
  isOther: boolean
  isUncategorized: boolean
}

function buildSlices(entries: DistributionEntry[]): Slice[] {
  const parsed = entries
    .map((entry) => ({ id: entry.id ?? '__uncategorized__', name: entry.name, value: Math.abs(Number(entry.total)) }))
    .filter((entry) => entry.value > 0)
    .sort((a, b) => b.value - a.value)

  const head = parsed.slice(0, MAX_SLICES)
  const tail = parsed.slice(MAX_SLICES)
  const otherTotal = tail.reduce((sum, entry) => sum + entry.value, 0)

  const withOther = otherTotal > 0 ? [...head, { id: '__other__', name: 'other', value: otherTotal }] : head

  const total = withOther.reduce((sum, entry) => sum + entry.value, 0)
  if (total === 0) return []

  let cursor = 0
  return withOther.map((entry, index) => {
    const fraction = entry.value / total
    const startAngle = cursor * 2 * Math.PI
    cursor += fraction
    const endAngle = cursor * 2 * Math.PI
    const isOther = entry.id === '__other__'
    const isUncategorized = entry.id === '__uncategorized__'
    return {
      id: entry.id,
      name: entry.name,
      value: entry.value,
      color: isOther ? OTHER_COLOR : SERIES_COLORS[index],
      startAngle,
      endAngle,
      isOther,
      isUncategorized,
    }
  })
}

/** One slice of a ring: from `startAngle` to `endAngle` (radians, clockwise from the top), between the two radii. */
function ringPath(cx: number, cy: number, outer: number, inner: number, startAngle: number, endAngle: number): string {
  // A whole ring can't be one arc: draw it as two halves.
  const sweep = Math.min(endAngle - startAngle, 2 * Math.PI - 0.0001)
  const end = startAngle + sweep
  const point = (r: number, angle: number) => `${cx + r * Math.sin(angle)} ${cy - r * Math.cos(angle)}`
  const largeArc = sweep > Math.PI ? 1 : 0
  return [
    `M ${point(outer, startAngle)}`,
    `A ${outer} ${outer} 0 ${largeArc} 1 ${point(outer, end)}`,
    `L ${point(inner, end)}`,
    `A ${inner} ${inner} 0 ${largeArc} 0 ${point(inner, startAngle)}`,
    'Z',
  ].join(' ')
}

interface PieChartProps {
  title: string
  entries: DistributionEntry[]
  currency?: string
  emptyLabel: string
  /** Label of the entry with no id: "Uncategorized" for categories (default), an em dash for "no account". */
  nullLabel?: string
}

export default function PieChart({ title, entries, currency, emptyLabel, nullLabel }: PieChartProps) {
  const { t } = useTranslation()
  const [hoveredId, setHoveredId] = useState<string | null>(null)

  const slices = useMemo(() => buildSlices(entries), [entries])
  const hovered = slices.find((slice) => slice.id === hoveredId) ?? null

  const labelFor = (slice: Slice) => {
    if (slice.isOther) return t('charts.other')
    if (slice.isUncategorized) return nullLabel ?? t('charts.uncategorized')
    return slice.name
  }

  const size = 200
  const radius = 94
  const inner = 66
  const center = size / 2
  const total = slices.reduce((sum, slice) => sum + slice.value, 0)
  const shown = hovered ?? null

  return (
    <div className="list-group p-4 sm:p-5">
      <h3 className="mb-3 section-title">{title}</h3>

      {slices.length === 0 ? (
        <div className="flex h-24 items-center justify-center text-sm text-muted-foreground sm:h-48">{emptyLabel}</div>
      ) : (
        // Phones: a smaller pie next to its legend, so the card stays short.
        <div className="flex flex-row items-center gap-3 sm:items-start sm:gap-4">
          <div className="relative shrink-0">
            <svg
              viewBox={`0 0 ${size} ${size}`}
              className="chart-appear h-24 w-24 sm:h-32 sm:w-32 2xl:h-44 2xl:w-44"
              role="img"
              aria-label={title}
            >
              {slices.map((slice) => {
                const isHovered = slice.id === hoveredId
                return (
                  <path
                    key={slice.id}
                    d={ringPath(center, center, isHovered ? radius + 4 : radius, inner, slice.startAngle, slice.endAngle)}
                    fill={slice.color}
                    stroke="hsl(var(--card))"
                    strokeWidth={2}
                    strokeLinejoin="round"
                    tabIndex={0}
                    role="button"
                    aria-label={`${labelFor(slice)}: ${formatMoney(slice.value, currency)}`}
                    className="cursor-pointer outline-none transition-[d] duration-150 focus-visible:opacity-80"
                    onPointerEnter={() => setHoveredId(slice.id)}
                    onPointerLeave={() => setHoveredId((current) => (current === slice.id ? null : current))}
                    onClick={() => setHoveredId((current) => (current === slice.id ? null : slice.id))}
                    onFocus={() => setHoveredId(slice.id)}
                    onBlur={() => setHoveredId((current) => (current === slice.id ? null : current))}
                  />
                )
              })}
            </svg>

            {/* The total in the middle; the slice under the finger or pointer instead while there is one. */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
              <span className="max-w-full truncate text-[0.625rem] leading-tight text-muted-foreground sm:text-xs">
                {shown ? labelFor(shown) : t('charts.total')}
              </span>
              <span className="max-w-full truncate font-display text-xs font-semibold tabular-nums text-foreground sm:text-sm">
                {formatWholeMoney(shown ? shown.value : total, currency ?? defaultCurrencySymbol())}
              </span>
              {shown && (
                <span className="text-[0.625rem] tabular-nums text-muted-foreground sm:text-xs">
                  {formatPercent((shown.value / total) * 100, 0)}
                </span>
              )}
            </div>
          </div>

          <ul className="min-w-0 flex-1 space-y-1.5">
            {slices.map((slice) => {
              return (
                <li
                  key={slice.id}
                  className="flex cursor-default items-center gap-2 rounded-md px-1 py-0.5 text-sm"
                  onClick={() => setHoveredId((current) => (current === slice.id ? null : slice.id))}
                  style={{ backgroundColor: slice.id === hoveredId ? 'hsl(var(--accent))' : undefined }}
                  onPointerEnter={() => setHoveredId(slice.id)}
                  onPointerLeave={() => setHoveredId((current) => (current === slice.id ? null : current))}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: slice.color }}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1 truncate text-foreground">
                    {labelFor(slice)}
                  </span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {formatMoney(slice.value, currency)}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
