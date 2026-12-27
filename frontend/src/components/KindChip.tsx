import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, TrendingUp, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { MoneyKind } from '@/lib/transaction-display'

const KINDS: Record<MoneyKind, { icon: LucideIcon; className: string }> = {
  out: { icon: ArrowUpRight, className: 'bg-negative/10 text-negative' },
  in: { icon: ArrowDownLeft, className: 'bg-positive/10 text-positive' },
  transfer: { icon: ArrowLeftRight, className: 'bg-info/10 text-info' },
  invest: { icon: TrendingUp, className: 'bg-invest/10 text-invest' },
}

const SIZES = {
  sm: 'h-8 w-8 rounded-[10px] [&>svg]:h-4 [&>svg]:w-4',
  md: 'h-10 w-10 rounded-[13px] [&>svg]:h-5 [&>svg]:w-5',
  lg: 'h-12 w-12 rounded-2xl [&>svg]:h-6 [&>svg]:w-6',
}


/** The kind's icon on its own tint: in front of a row, on a detail page, in a summary. */
export default function KindChip({ kind, size = 'md', className }: { kind: MoneyKind; size?: keyof typeof SIZES; className?: string }) {
  const { icon: Icon, className: tone } = KINDS[kind]
  return (
    <span className={cn('flex shrink-0 items-center justify-center', SIZES[size], tone, className)} aria-hidden>
      <Icon strokeWidth={2} />
    </span>
  )
}
