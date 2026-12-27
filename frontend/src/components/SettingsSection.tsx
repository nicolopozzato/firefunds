import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface SettingsSectionProps {
  title: string
  /** What the group is for, under it, when its name alone doesn't say. */
  description?: string
  /** Beside the title, on the right (a button that acts on the whole group). */
  actions?: ReactNode
  contentClassName?: string
  children: ReactNode
}

/**
 * A group of settings, as in a phone's settings: its name above, its rows in
 * one rounded box, a line under it when the name needs one. Every settings
 * page (preferences, administration) is made of these.
 */
export default function SettingsSection({ title, description, actions, contentClassName, children }: SettingsSectionProps) {
  return (
    <section className="space-y-2">
      <div className="flex min-h-6 items-end justify-between gap-3 px-1">
        <h2 className="group-label">{title}</h2>
        {actions}
      </div>
      <div className={cn('list-group px-4 py-3', contentClassName)}>{children}</div>
      {description && <p className="px-4 text-xs text-muted-foreground">{description}</p>}
    </section>
  )
}
