import { Link } from 'react-router-dom'
import { ChevronRight, type LucideIcon } from 'lucide-react'

export interface SettingsListEntry {
  label: string
  href: string
  icon: LucideIcon
  /** On the right, before the chevron, e.g. a count. */
  detail?: string
}

/**
 * A group of rows leading to pages, like a phone's settings: More, Settings
 * and the server's pages. Icons stay neutral: colour is for meaning.
 */
export default function SettingsList({ title, entries }: { title?: string; entries: SettingsListEntry[] }) {
  if (entries.length === 0) return null
  return (
    <section>
      {title && <h2 className="group-label mb-1.5 px-1">{title}</h2>}
      <div className="list-group divide-y divide-border/70">
        {entries.map((entry) => (
          <Link
            key={entry.href}
            to={entry.href}
            className="flex min-h-[3.25rem] items-center gap-3 px-4 py-2.5 text-[0.9375rem] font-medium transition-colors active:bg-accent hover:bg-accent/60"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-muted text-foreground">
              <entry.icon className="h-[1.125rem] w-[1.125rem]" />
            </span>
            <span className="min-w-0 flex-1 truncate">{entry.label}</span>
            {entry.detail && <span className="text-sm text-muted-foreground">{entry.detail}</span>}
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" />
          </Link>
        ))}
      </div>
    </section>
  )
}
