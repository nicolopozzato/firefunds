import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface LegendEntry {
  id: string
  label: string
  color: string
  /** On the right of the entry, e.g. the period's change. */
  detail?: ReactNode
}

/** The lines of a chart, each turned on or off by a tap; the colour mark mirrors the line. */
export default function SeriesLegend({
  entries,
  hidden,
  onToggle,
  columns = 2,
}: {
  entries: LegendEntry[]
  hidden: Set<string>
  onToggle: (id: string) => void
  columns?: 1 | 2 | 3
}) {
  return (
    <ul className={cn('grid gap-x-6 gap-y-0.5', columns === 2 && 'sm:grid-cols-2', columns === 3 && 'sm:grid-cols-2 lg:grid-cols-3')}>
      {entries.map((entry) => {
        const isHidden = hidden.has(entry.id)
        return (
          <li key={entry.id}>
            <button
              type="button"
              aria-pressed={!isHidden}
              onClick={() => onToggle(entry.id)}
              className={cn('flex min-h-9 w-full items-center gap-2 rounded-md px-1 text-left text-sm transition-colors hover:bg-accent', isHidden && 'opacity-50')}
            >
              <span className="h-0.5 w-3.5 shrink-0 rounded-full" style={{ backgroundColor: entry.color }} aria-hidden />
              <span className={cn('min-w-0 flex-1 truncate', isHidden && 'line-through')}>{entry.label}</span>
              {entry.detail && <span className="shrink-0 text-xs tabular-nums">{entry.detail}</span>}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
