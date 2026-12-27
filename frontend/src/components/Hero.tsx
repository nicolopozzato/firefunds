import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface HeroProps {
  /** What the figure is, with its day: "Net worth today". */
  label: ReactNode
  value: ReactNode
  /** Under the figure: how it moved, e.g. "+3,225.98 € (+5.7%) in the period". */
  detail?: ReactNode
  /** Under it all, e.g. a small line chart. */
  children?: ReactNode
  className?: string
}

/** The one figure a page is about, large, with what it is above and how it moved below. */
export default function Hero({ label, value, detail, children, className }: HeroProps) {
  return (
    <section className={cn('flex flex-col gap-1 px-1', className)}>
      <p className="stat-label">{label}</p>
      <p className="figure-xl">{value}</p>
      {detail && <div className="text-sm font-medium">{detail}</div>}
      {children && <div className="mt-2">{children}</div>}
    </section>
  )
}
