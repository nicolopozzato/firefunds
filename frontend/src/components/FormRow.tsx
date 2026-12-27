import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Phones: a form as a list, like a phone's settings. Each row has its label
 * on the left and the value on the right; the control in it loses its frame
 * (`.form-row-value` in index.css), a picker still opens its panel.
 */
export function FormRowGroup({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('list-group divide-y divide-border/70', className)}>{children}</div>
}

interface FormRowProps {
  label?: ReactNode
  htmlFor?: string
  children: ReactNode
  /** The control takes the whole row, left-aligned (a description, notes): the label, if any, goes above. */
  wide?: boolean
  className?: string
}

export default function FormRow({ label, htmlFor, children, wide, className }: FormRowProps) {
  return (
    <div className={cn('flex min-h-14 gap-3 px-4 py-2', wide ? 'flex-col justify-center gap-1' : 'items-center', className)}>
      {label && (
        <label htmlFor={htmlFor} className={cn('shrink-0 text-[0.9375rem] text-muted-foreground', wide ? 'pt-1 text-[0.8125rem]' : 'min-w-24 max-w-[55%]')}>
          {label}
        </label>
      )}
      <div className={cn('form-row-value min-w-0 flex-1', wide && 'form-row-value-wide')}>{children}</div>
    </div>
  )
}
