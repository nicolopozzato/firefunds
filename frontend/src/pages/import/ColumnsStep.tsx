import { useTranslation } from 'react-i18next'
import Combobox from '@/components/Combobox'
import FormRow from '@/components/FormRow'
import FormSection from '@/components/FormSection'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import SegmentedControl from '@/components/ui/segmented-control'
import { Switch } from '@/components/ui/switch'
import { DATE_FORMATS, guessSettings, type CsvEncoding, type CsvRow, type CsvSettings } from '@/lib/csv'
import type { ImportPreset } from '@/lib/import-api'
import { cn, formatMoney, formatShortDate } from '@/lib/utils'
import { SelectField } from './shared'

const NONE = '__none__'

interface ColumnsStepProps {
  fileName: string
  /** A spreadsheet's sheets (more than one: the user picks). */
  sheets: string[]
  sheet: string
  onSheet: (sheet: string) => void
  /** Only a CSV file has an encoding to choose. */
  onEncoding: ((encoding: CsvEncoding) => void) | null
  table: string[][]
  settings: CsvSettings
  onSettings: (settings: CsvSettings) => void
  parsed: CsvRow[]
  validCount: number
  preset: ImportPreset | null
  accounts: { id: string; name: string }[]
  accountId: string
  onAccount: (id: string) => void
  savePreset: boolean
  onSavePreset: (save: boolean) => void
  presetName: string
  onPresetName: (name: string) => void
  symbol: string
}

/** How the file reads: one account or several, which column is what, as the first lines show it. */
export default function ColumnsStep(props: ColumnsStepProps) {
  const { t } = useTranslation()
  const { settings, table } = props
  const set = (patch: Partial<CsvSettings>) => props.onSettings({ ...settings, ...patch })
  const header = table[settings.skipRows] ?? []
  const columns = header.map((name, i) => ({ value: String(i), label: `${columnLetter(i)} · ${name.trim() || '—'}` }))
  const optional = (value: number | null, onChange: (column: number | null) => void, label: string) => (
    <FormRow label={label}>
      <SelectField
        label={label}
        value={value === null ? NONE : String(value)}
        onChange={(v) => onChange(v === NONE ? null : Number(v))}
        options={[{ value: NONE, label: t('csvImport.none') }, ...columns]}
      />
    </FormRow>
  )

  return (
    <>
      <FormSection
        title={props.fileName}
        aside={props.preset && <Badge variant="outline" className="shrink-0 font-normal">{t('csvImport.recognised', { name: props.preset.name })}</Badge>}
        contentClassName="px-0 py-0"
      >
        <div className="px-4 py-3">
          <SegmentedControl
            label={t('csvImport.fileKind')}
            value={settings.accountMode}
            onChange={(accountMode) => set({ accountMode, accountColumn: settings.accountColumn ?? 0 })}
            fill
            options={[
              { value: 'fixed', label: t('csvImport.kindStatement') },
              { value: 'column', label: t('csvImport.kindLedger') },
            ]}
          />
          <p className="mt-2 text-xs text-muted-foreground">{t(settings.accountMode === 'fixed' ? 'csvImport.kindStatementHint' : 'csvImport.kindLedgerHint')}</p>
        </div>
        <div className="divide-y divide-border/70 border-t border-border/70">
          {settings.accountMode === 'fixed' ? (
            <FormRow label={t('csvImport.account')}>
              <Combobox
                options={props.accounts.map((item) => ({ value: item.id, label: item.name }))}
                value={props.accountId}
                onChange={props.onAccount}
                placeholder={t('transactionForm.choose')}
              />
            </FormRow>
          ) : (
            <FormRow label={t('csvImport.accountColumn')}>
              <SelectField label={t('csvImport.accountColumn')} value={String(settings.accountColumn ?? 0)} onChange={(v) => set({ accountColumn: Number(v) })} options={columns} />
            </FormRow>
          )}
          {props.sheets.length > 1 && (
            <FormRow label={t('csvImport.sheet')}>
              <SelectField label={t('csvImport.sheet')} value={props.sheet} onChange={props.onSheet} options={props.sheets.map((name) => ({ value: name, label: name }))} />
            </FormRow>
          )}
          {props.onEncoding && (
            <FormRow label={t('csvImport.encoding')}>
              <SelectField
                label={t('csvImport.encoding')}
                value={settings.encoding}
                onChange={(encoding) => props.onEncoding?.(encoding as CsvEncoding)}
                options={[
                  { value: 'utf-8', label: 'UTF-8' },
                  { value: 'windows-1252', label: 'Windows (Latin-1)' },
                ]}
              />
            </FormRow>
          )}
          <FormRow label={t('csvImport.skipRows')} htmlFor="skipRows">
            <Input
              id="skipRows"
              type="number"
              inputMode="numeric"
              min="0"
              max="50"
              value={settings.skipRows}
              // Another header: the columns are guessed again from it.
              onChange={(e) => props.onSettings(guessSettings(table, settings.encoding, settings.delimiter, Math.max(0, Number(e.target.value) || 0)))}
            />
          </FormRow>
        </div>
      </FormSection>
      <p className="-mt-3 px-4 text-xs text-muted-foreground">
        {settings.accountMode === 'column' ? `${t('csvImport.accountColumnHint')} ` : ''}
        {t('csvImport.skipRowsHint')}
        {props.onEncoding ? ` ${t('csvImport.encodingHint')}` : ''}
      </p>

      <FormSection title={t('csvImport.columns')} contentClassName="px-0 py-0 divide-y divide-border/70">
        <FormRow label={t('csvImport.dateColumn')}>
          <SelectField label={t('csvImport.dateColumn')} value={String(settings.dateColumn)} onChange={(v) => set({ dateColumn: Number(v) })} options={columns} />
        </FormRow>
        <FormRow label={t('csvImport.dateFormat')}>
          <SelectField
            label={t('csvImport.dateFormat')}
            value={settings.dateFormat}
            onChange={(v) => set({ dateFormat: v as CsvSettings['dateFormat'] })}
            options={DATE_FORMATS.map((format) => ({ value: format, label: format }))}
          />
        </FormRow>
        <FormRow label={t('csvImport.amountMode')}>
          <SelectField
            label={t('csvImport.amountMode')}
            value={settings.amountMode}
            onChange={(v) => set({ amountMode: v as CsvSettings['amountMode'] })}
            options={[
              { value: 'single', label: t('csvImport.amountSingle') },
              { value: 'split', label: t('csvImport.amountSplit') },
            ]}
          />
        </FormRow>
        {settings.amountMode === 'single' ? (
          <FormRow label={t('csvImport.amountColumn')}>
            <SelectField label={t('csvImport.amountColumn')} value={String(settings.amountColumn)} onChange={(v) => set({ amountColumn: Number(v) })} options={columns} />
          </FormRow>
        ) : (
          <>
            <FormRow label={t('csvImport.debitColumn')}>
              <SelectField label={t('csvImport.debitColumn')} value={String(settings.debitColumn)} onChange={(v) => set({ debitColumn: Number(v) })} options={columns} />
            </FormRow>
            <FormRow label={t('csvImport.creditColumn')}>
              <SelectField label={t('csvImport.creditColumn')} value={String(settings.creditColumn)} onChange={(v) => set({ creditColumn: Number(v) })} options={columns} />
            </FormRow>
          </>
        )}
        <FormRow label={t('csvImport.decimal')}>
          <SelectField
            label={t('csvImport.decimal')}
            value={settings.decimal}
            onChange={(v) => set({ decimal: v as CsvSettings['decimal'] })}
            options={[
              { value: ',', label: '1.234,56' },
              { value: '.', label: '1,234.56' },
            ]}
          />
        </FormRow>
        <FormRow label={t('csvImport.invert')} htmlFor="invert">
          <div className="flex justify-end">
            <Switch id="invert" checked={settings.invert} onCheckedChange={(invert) => set({ invert })} />
          </div>
        </FormRow>
        <FormRow label={t('csvImport.descriptionColumns')} wide>
          <div className="flex flex-wrap gap-1.5 py-1">
            {columns.map((column) => {
              const on = settings.descriptionColumns.includes(Number(column.value))
              return (
                <button
                  key={column.value}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    set({ descriptionColumns: on ? settings.descriptionColumns.filter((c) => c !== Number(column.value)) : [...settings.descriptionColumns, Number(column.value)] })
                  }
                  className={cn('rounded-full border px-3 py-1 text-xs', on ? 'border-primary bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent')}
                >
                  {column.label}
                </button>
              )
            })}
          </div>
        </FormRow>
        {optional(settings.counterpartyColumn, (counterpartyColumn) => set({ counterpartyColumn }), t('csvImport.counterpartyColumn'))}
        {optional(settings.categoryColumn, (categoryColumn) => set({ categoryColumn }), t('csvImport.categoryColumn'))}
        {optional(settings.tagsColumn, (tagsColumn) => set({ tagsColumn }), t('csvImport.tagsColumn'))}
        {optional(settings.notesColumn, (notesColumn) => set({ notesColumn }), t('csvImport.notesColumn'))}
      </FormSection>
      <p className="-mt-3 px-4 text-xs text-muted-foreground">{t('csvImport.descriptionColumnsHint')}</p>

      <FormSection
        title={t('csvImport.sample')}
        aside={<span className="shrink-0 text-xs text-muted-foreground">{t('csvImport.readCount', { valid: props.validCount, total: props.parsed.length })}</span>}
        contentClassName="px-4 py-1"
      >
        <div className="divide-y divide-border/70 text-sm">
          {props.parsed.slice(0, 6).map((row) => (
            <div key={row.line} className="flex items-center gap-3 py-2">
              <span className={cn('w-24 shrink-0 tabular-nums', row.date === null && 'text-destructive')}>{row.date ? formatShortDate(row.date) : t('csvImport.noDate')}</span>
              <span className="min-w-0 flex-1 truncate">
                {settings.accountMode === 'column' && <span className="text-muted-foreground">{row.account || '?'} · </span>}
                {row.description || <span className="text-muted-foreground">—</span>}
                {row.category && <span className="text-muted-foreground"> · {row.category}</span>}
              </span>
              <span className={cn('shrink-0 tabular-nums', row.amount === null ? 'text-destructive' : !row.amount.startsWith('-') && 'text-positive', 'font-medium')}>
                {row.amount !== null ? formatMoney(row.amount, props.symbol) : t('csvImport.noAmount')}
              </span>
            </div>
          ))}
        </div>
        <div className="-mx-4 mt-1 divide-y divide-border/70 border-t border-border/70">
          <FormRow label={t(props.preset ? 'csvImport.updatePreset' : 'csvImport.savePreset')} htmlFor="savePreset">
            <div className="flex justify-end">
              <Switch id="savePreset" checked={props.savePreset} onCheckedChange={props.onSavePreset} />
            </div>
          </FormRow>
          {props.savePreset && (
            <FormRow label={t('csvImport.presetName')} htmlFor="presetName">
              <Input id="presetName" value={props.presetName} maxLength={100} onChange={(e) => props.onPresetName(e.target.value)} />
            </FormRow>
          )}
        </div>
      </FormSection>
    </>
  )
}

/** A, B, … Z, AA, AB… as spreadsheets name columns. */
function columnLetter(index: number): string {
  let name = ''
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name
  return name
}
