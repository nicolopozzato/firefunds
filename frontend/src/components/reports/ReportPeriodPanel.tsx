import { useTranslation } from 'react-i18next'
import { parseISO } from 'date-fns'
import { ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import ReportPanel from './ReportPanel'
import { dateLocale, formatReportRange, periodLabel, signedMoney } from '@/lib/report-format'
import { cn, formatMoney, formatPercent, moneyColorClass } from '@/lib/utils'
import type { CategoryTable, IncomeExpenseReport, ReportPeriod } from '@/types/report'
import type { CategoryCell } from './CategoryTable'

interface ReportPeriodPanelProps {
  report: IncomeExpenseReport
  /** The column opened, null when closed. */
  index: number | null
  onClose: () => void
  /** A category of the column: its transactions. */
  onOpenCell: (cell: CategoryCell) => void
  /** The report on this column alone. */
  onFocus: (period: ReportPeriod) => void
}

function Row({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={cn('text-sm font-medium tabular-nums', className)}>{value}</span>
    </div>
  )
}

/** One flow's categories in the column, largest first, each opening its transactions. */
function Categories({
  title,
  flow,
  table,
  index,
  period,
  label,
  currency,
  onOpenCell,
}: {
  title: string
  flow: 'expense' | 'income'
  table: CategoryTable
  index: number
  period: ReportPeriod
  label: string
  currency: string | null
  onOpenCell: (cell: CategoryCell) => void
}) {
  const { t } = useTranslation()
  const rows = table.rows
    .map((row) => ({ row, value: Number(row.values[index] ?? 0) }))
    .filter(({ value }) => value !== 0)
    .sort((a, b) => b.value - a.value)
  if (rows.length === 0) return null
  const max = rows[0].value

  return (
    <section className="space-y-1">
      <h3 className="group-label pt-3">{title}</h3>
      <ul>
        {rows.map(({ row, value }) => {
          const name = row.name ?? t('reports.noCategory')
          return (
            <li key={row.id ?? 'none'}>
              <button
                type="button"
                className="flex w-full items-center gap-3 rounded-lg py-2 text-left transition-colors hover:bg-accent/60 active:bg-accent"
                onClick={() =>
                  onOpenCell({ flow, categoryId: row.id, categoryName: name, from: period.from, to: period.to, label, total: String(value) })
                }
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm">{name}</span>
                    <span className={cn('shrink-0 text-sm tabular-nums', flow === 'income' && 'text-positive')}>{formatMoney(value, currency)}</span>
                  </span>
                  <span className="mt-1 block h-1 overflow-hidden rounded-full bg-muted">
                    <span
                      className={cn('block h-full rounded-full', flow === 'income' ? 'bg-positive' : 'bg-foreground/70')}
                      style={{ width: `${Math.max(2, (value / max) * 100)}%` }}
                    />
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/**
 * One column of the income and expenses report opened: what came in, went
 * out and was saved, then its categories, each leading to its transactions.
 */
export default function ReportPeriodPanel({ report, index, onClose, onOpenCell, onFocus }: ReportPeriodPanelProps) {
  const { t, i18n } = useTranslation()
  const locale = dateLocale(i18n.language)
  const period = index !== null ? report.periods[index] : null
  const currency = report.currencySymbol
  const sameColumns = report.comparison !== null && report.comparison.periods.length === report.periods.length
  const before = period && sameColumns && index !== null ? report.comparison!.periods[index] : null

  const label = period ? periodLabel(period.key, report.by, locale, true) : ''
  const income = period ? Number(period.income) : 0
  const rate = period && income > 0 ? (Number(period.balance) / income) * 100 : null
  const isWholeReport = report.periods.length === 1

  return (
    <ReportPanel
      open={period !== null}
      onClose={onClose}
      title={label}
      description={period?.partial ? formatReportRange(parseISO(period.from), parseISO(period.to), locale) : undefined}
      footer={
        period && !isWholeReport ? (
          <Button variant="outline" className="w-full" onClick={() => onFocus(period)}>
            {t('reports.focusPeriod', { period: label })}
          </Button>
        ) : undefined
      }
    >
      {period && index !== null && (
        <div className="space-y-1">
          <div className="divide-y">
            <Row label={t('reports.income')} value={formatMoney(period.income, currency)} className="text-positive" />
            <Row label={t('reports.expenses')} value={formatMoney(period.expenses, currency)} />
            <Row
              label={rate !== null ? t('reports.savedRate', { rate: formatPercent(rate, 0) }) : t('reports.saved')}
              value={signedMoney(period.balance, currency)}
              className={moneyColorClass(period.balance)}
            />
            {Number(period.invested) !== 0 && <Row label={t('reports.invested')} value={formatMoney(period.invested, currency)} />}
          </div>
          {before && (
            <p className="pt-1 text-xs text-muted-foreground">
              {t('reports.periodBefore', {
                period: periodLabel(before.key, report.by, locale, true),
                income: formatMoney(before.income, currency),
                expenses: formatMoney(before.expenses, currency),
              })}
            </p>
          )}
          <Categories title={t('reports.expensesByCategory')} flow="expense" table={report.expenses} index={index} period={period} label={label} currency={currency} onOpenCell={onOpenCell} />
          <Categories title={t('reports.incomeByCategory')} flow="income" table={report.income} index={index} period={period} label={label} currency={currency} onOpenCell={onOpenCell} />
        </div>
      )}
    </ReportPanel>
  )
}
