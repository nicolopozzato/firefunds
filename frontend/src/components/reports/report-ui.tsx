import type { ReactNode } from 'react'
import Hero from '@/components/Hero'
import { cn, formatPercent } from '@/lib/utils'

/**
 * A change in percent, coloured by what it means: more income is good, more
 * expenses are not (`higherIsBetter` false).
 */
export function ChangePercent({ value, higherIsBetter = true, className }: { value: number | null; higherIsBetter?: boolean; className?: string }) {
  if (value === null || !Number.isFinite(value)) return <span className={cn('text-muted-foreground', className)}>—</span>
  const good = higherIsBetter ? value > 0 : value < 0
  return (
    <span className={cn('tabular-nums', value === 0 ? 'text-muted-foreground' : good ? 'text-positive' : 'text-negative', className)}>
      {value > 0 ? '+' : ''}
      {formatPercent(value, Math.abs(value) < 10 ? 1 : 0)}
    </span>
  )
}

/** A line of a chart's tooltip: a dot, a label, a value. */
export function TooltipLine({ color, label, value, muted }: { color?: string; label: string; value: string; muted?: boolean }) {
  return (
    <span className={cn('flex items-center gap-1.5 whitespace-nowrap text-xs', muted && 'opacity-70')}>
      {color && <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />}
      <span className="text-muted-foreground">{label}:</span>
      <span className="font-semibold tabular-nums text-foreground">{value}</span>
    </span>
  )
}

/** A report section: a card with a title and, on the right, its options or legend. */
export function ReportCard({ title, actions, children, className }: { title: string; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('min-w-0 list-group p-4 sm:p-5', className)}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="section-title">{title}</h3>
        {actions}
      </div>
      {children}
    </section>
  )
}

/** A report's summary: its one figure large, the others as rows beside it (under it on phones). */
export function ReportSummary({ label, value, detail, children }: { label: string; value: ReactNode; detail?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
      <Hero label={label} value={value} detail={detail} />
      <dl className="list-group divide-y divide-border/70">{children}</dl>
    </div>
  )
}

export function SummaryRow({ label, value, detail }: { label: string; value: ReactNode; detail?: ReactNode }) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-4 px-4 py-2.5">
      <dt className="text-[0.9375rem] text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right">
        <div className="text-[0.9375rem] font-semibold tabular-nums">{value}</div>
        {detail && <div className="text-xs tabular-nums text-muted-foreground">{detail}</div>}
      </dd>
    </div>
  )
}
