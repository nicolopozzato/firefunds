import type { ReactNode } from 'react'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

interface SettingRowProps {
  label: string
  /** A line under the label, when the name alone doesn't say enough. */
  hint?: string
  htmlFor?: string
  /** A control too wide to share the row on phones (a select, a group of options): it goes under the label there. */
  wide?: boolean
  children: ReactNode
}

/** One setting: what it is on the left, its control on the right. */
export default function SettingRow({ label, hint, htmlFor, wide, children }: SettingRowProps) {
  return (
    <div
      className={cn(
        'flex min-h-12 justify-between gap-4 py-3 first:pt-1 last:pb-1 sm:gap-6',
        wide ? 'flex-col gap-2 sm:flex-row sm:items-center' : 'items-center'
      )}
    >
      <div className="min-w-0 space-y-0.5">
        <Label htmlFor={htmlFor} className="text-[0.9375rem] font-normal">
          {label}
        </Label>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      {/* Inputs and pickers lose their frame, as in the forms' rows (`.form-row-value`). */}
      <div className={cn('form-row-value', wide ? 'sm:w-64' : 'min-w-0 max-w-[60%] shrink-0')}>{children}</div>
    </div>
  )
}
