import NumberInput from '@/components/NumberInput'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import FormRow from '@/components/FormRow'
import { cn, formatDateTime, formatMoney } from '@/lib/utils'
import { isIncomplete, newAdjustmentRow, type AdjustmentRow } from '@/lib/account-adjustments'

interface AccountAdjustmentsFieldProps {
  rows: AdjustmentRow[]
  onChange: (rows: AdjustmentRow[]) => void
  currencySymbol: string | null
  /** Tells the form whether a row is open, so it isn't saved with that row's changes left behind. */
  onEditingChange: (isEditing: boolean) => void
  /** The form tried to save while a row was open. */
  showOpenRowError: boolean
}

/** The row being edited: a copy, written back on "Done", dropped on "Cancel". */
interface Draft {
  row: AdjustmentRow
  isNew: boolean
  showErrors: boolean
}

/**
 * An asset account's other changes to its balance (AccountAdjustment):
 * money that is neither income nor an expense, e.g. cash already there or a
 * correction. Kept here only, never listed among the transactions. Part of
 * the form's balance section, under the opening balance.
 *
 * A compact list (what, when, how much); the fields open for one row at a
 * time, the one being added or edited.
 */
export default function AccountAdjustmentsField({
  rows,
  onChange,
  currencySymbol,
  onEditingChange,
  showOpenRowError,
}: AccountAdjustmentsFieldProps) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState<Draft | null>(null)

  const open = (next: Draft | null) => {
    setDraft(next)
    onEditingChange(next !== null)
  }

  const commit = () => {
    if (!draft) return
    if (isIncomplete(draft.row)) {
      setDraft({ ...draft, showErrors: true })
      return
    }
    onChange(draft.isNew ? [...rows, draft.row] : rows.map((row) => (row.key === draft.row.key ? draft.row : row)))
    open(null)
  }

  const remove = (key: string) => {
    onChange(rows.filter((row) => row.key !== key))
    if (draft?.row.key === key) open(null)
  }

  const updateDraft = (changes: Partial<AdjustmentRow>) => {
    if (draft) setDraft({ ...draft, row: { ...draft.row, ...changes } })
  }

  const isMissing = !!draft && draft.showErrors && isIncomplete(draft.row)

  const editor = draft && (
    <div className="bg-muted/40">
      <FormRow wide>
        <Input
          id="adjustment-description"
          maxLength={255}
          placeholder={t('accountsCommon.adjustmentDescription')}
          value={draft.row.description}
          onChange={(e) => updateDraft({ description: e.target.value })}
        />
      </FormRow>
      <FormRow label={t('accountsCommon.adjustmentDate')} htmlFor="adjustment-date" className="border-t border-border/70">
        <Input id="adjustment-date" type="date" value={draft.row.date} onChange={(e) => updateDraft({ date: e.target.value })} />
      </FormRow>
      <FormRow label={t('accountsCommon.adjustmentAmount')} htmlFor="adjustment-amount" className="border-t border-border/70">
        <NumberInput
 allowNegative
          id="adjustment-amount"
          className="tabular-nums"
          value={draft.row.amount}
          onValueChange={(value) => updateDraft({ amount: value })}
        />
      </FormRow>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 px-4 py-2.5">
        <p className={cn('text-xs', isMissing ? 'text-destructive' : 'text-muted-foreground')}>
          {isMissing ? t('accountsCommon.adjustmentIncomplete') : t('accountsCommon.adjustmentAmountHint')}
        </p>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => open(null)}>
            {t('common.cancel')}
          </Button>
          <Button type="button" size="sm" onClick={commit}>
            {t('accountsCommon.adjustmentDone')}
          </Button>
        </div>
      </div>
    </div>
  )

  return (
    <section className="space-y-2">
      <h2 className="group-label px-1">{t('accountsCommon.sectionAdjustments')}</h2>
      <ul className="list-group divide-y divide-border/70">
        {rows.map((row) =>
          draft && !draft.isNew && draft.row.key === row.key ? (
            <li key={row.key}>{editor}</li>
          ) : (
            <li key={row.key} className="flex min-h-14 items-center gap-3 py-2 pl-4 pr-2">
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => open({ row, isNew: false, showErrors: false })}>
                <div className={cn('truncate text-[0.9375rem]', !row.description && 'text-muted-foreground')}>
                  {row.description || t('accountsCommon.adjustmentNoDescription')}
                </div>
                <div className="text-xs text-muted-foreground">{formatDateTime(row.date)}</div>
              </button>
              <span className={cn('shrink-0 text-[0.9375rem] font-semibold tabular-nums', Number(row.amount) < 0 && 'text-negative')}>
                {formatMoney(row.amount, currencySymbol)}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-muted-foreground"
                aria-label={t('accountsCommon.removeAdjustment')}
                title={t('accountsCommon.removeAdjustment')}
                onClick={() => remove(row.key)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          )
        )}
        {draft?.isNew && <li>{editor}</li>}
        {!draft && (
          <li>
            <button
              type="button"
              className="flex min-h-12 w-full items-center gap-2 px-4 text-[0.9375rem] font-medium"
              onClick={() => open({ row: newAdjustmentRow(), isNew: true, showErrors: false })}
            >
              <Plus className="h-4 w-4" />
              {t('accountsCommon.addAdjustment')}
            </button>
          </li>
        )}
      </ul>
      {showOpenRowError && draft ? (
        <p className="px-4 text-xs text-destructive">{t('accountsCommon.adjustmentOpen')}</p>
      ) : (
        <p className="px-4 text-xs text-muted-foreground">{t('accountsCommon.adjustmentsHint')}</p>
      )}
    </section>
  )
}
