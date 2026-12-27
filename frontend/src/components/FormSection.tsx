import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface FormSectionProps {
  title: ReactNode
  /** Something at the right of the title (e.g. a badge, a count). */
  aside?: ReactNode
  className?: string
  /** The box's own spacing; `px-0 py-0` for a box made of rows. */
  contentClassName?: string
  children: ReactNode
}

/** A group of a page's fields or rows under a title, as the settings show them: the title above, the box below. */
export default function FormSection({ title, aside, className, contentClassName, children }: FormSectionProps) {
  return (
    <section className={cn('space-y-2', className)}>
      <div className="flex min-h-6 items-end justify-between gap-3 px-1">
        <h2 className="group-label min-w-0 truncate">{title}</h2>
        {aside}
      </div>
      <div className={cn('list-group p-4', contentClassName)}>{children}</div>
    </section>
  )
}
