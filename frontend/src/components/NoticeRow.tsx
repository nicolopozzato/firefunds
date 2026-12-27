import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

/** One line that sums up something waiting, and leads to where it is dealt with. */
export default function NoticeRow({ to, icon, children, className }: { to: string; icon: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Link to={to} className={cn('list-group flex min-h-[3.5rem] items-center gap-3 px-4 py-2.5 transition-colors active:bg-accent hover:bg-accent/60', className)}>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-warning/15 text-warning [&>svg]:h-4 [&>svg]:w-4">{icon}</span>
      <span className="min-w-0 flex-1 truncate text-[0.9375rem] font-semibold">{children}</span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" />
    </Link>
  )
}
