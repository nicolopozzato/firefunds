import { useTranslation } from 'react-i18next'
import { TriangleAlert } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'

export type Step = 'file' | 'columns' | 'match' | 'review' | 'done'

/** The steps this file goes through (a Firefly export has no columns to choose, a bank's statement may have nothing to match). */
export function Steps({ steps, step }: { steps: Step[]; step: Step }) {
  const { t } = useTranslation()
  const current = steps.indexOf(step)
  return (
    <ol className="flex flex-wrap items-center gap-2 text-sm">
      {steps.map((name, i) => (
        <li key={name} className="flex items-center gap-2">
          <span
            className={cn(
              'flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold',
              i <= current ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
            )}
          >
            {i + 1}
          </span>
          <span className={cn(i === current ? 'font-medium' : 'text-muted-foreground', i !== current && 'max-sm:hidden')}>{t(`csvImport.step_${name}`)}</span>
          {i < steps.length - 1 && <span className="mx-1 h-px w-6 bg-border" aria-hidden />}
        </li>
      ))}
    </ol>
  )
}

const SKIPPED_KINDS: Record<string, string> = {
  withdrawal: 'csvImport.countWithdrawals',
  deposit: 'csvImport.countDeposits',
  transfer: 'csvImport.countTransfers',
  'opening balance': 'csvImport.skippedOpenings',
  reconciliation: 'csvImport.skippedReconciliations',
}

/** A Firefly export's lines left out, by kind: never missed, since every balance depends on them. */
export function SkippedRows({ skipped }: { skipped: Record<string, number> }) {
  const { t } = useTranslation()
  const kinds = Object.entries(skipped)
  if (kinds.length === 0) return null
  const total = kinds.reduce((sum, [, count]) => sum + count, 0)
  const list = kinds.map(([kind, count]) => (SKIPPED_KINDS[kind] ? t(SKIPPED_KINDS[kind], { count }) : t('csvImport.skippedOther', { count, type: kind })))
  return (
    <div role="alert" className="flex gap-3 rounded-lg border border-warning/40 bg-warning/10 p-4 text-sm">
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
      <div className="space-y-1">
        <p className="font-medium">{t('csvImport.skippedTitle', { count: total })}</p>
        <p>{list.join(', ')}</p>
        <p className="text-muted-foreground">{t('csvImport.skippedHint')}</p>
      </div>
    </div>
  )
}

export function SelectField({ value, onChange, options, label }: { value: string; onChange: (value: string) => void; options: { value: string; label: string }[]; label?: string }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
