import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { MobileListCard, MobileListRow, MobileListSection, MobileListSkeleton } from '@/components/MobileList'
import { useTransactionDistributions } from '@/hooks/use-transactions'
import { useAllClassification } from '@/hooks/use-classification'
import { formatMoney } from '@/lib/utils'
import type { DistributionEntry } from '@/types/transaction'

/** A thin bar as long as the category's share of the largest. */
function ShareBar({ share, className }: { share: number; className: string }) {
  return (
    <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-muted" aria-hidden>
      <span className={`block h-full rounded-full ${className}`} style={{ width: `${Math.max(share * 100, 2)}%` }} />
    </span>
  )
}

function Figures({ title, entries, barClassName, valueClassName }: { title: string; entries: DistributionEntry[]; barClassName: string; valueClassName?: string }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const rows = entries
    .map((entry) => ({ ...entry, amount: Math.abs(Number(entry.total)) }))
    .filter((entry) => entry.amount > 0)
    .sort((a, b) => b.amount - a.amount)
  if (rows.length === 0) return null
  const total = rows.reduce((sum, row) => sum + row.amount, 0)
  const largest = rows[0].amount

  return (
    <MobileListSection title={title} total={formatMoney(total)}>
      <MobileListCard>
        {rows.map((row) => (
          <MobileListRow
            key={row.id ?? 'none'}
            title={row.name ?? t('categoryFigures.none')}
            extra={<ShareBar share={row.amount / largest} className={barClassName} />}
            value={formatMoney(row.amount)}
            valueClassName={valueClassName}
            onClick={row.id ? () => navigate(`/categories/${row.id}`) : undefined}
          />
        ))}
      </MobileListCard>
    </MobileListSection>
  )
}

/**
 * The categories with their figures for the period: what went out and came
 * in through each, largest first; the categories with nothing in the period
 * gathered at the end.
 */
export default function CategoryPeriodFigures() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { data: expenses, isLoading: expensesLoading } = useTransactionDistributions('withdrawal')
  const { data: income, isLoading: incomeLoading } = useTransactionDistributions('deposit')
  const { data: all } = useAllClassification('categories')

  if (expensesLoading || incomeLoading) return <MobileListSkeleton />

  const used = new Set([...(expenses?.categories ?? []), ...(income?.categories ?? [])].filter((entry) => Number(entry.total) !== 0).map((entry) => entry.id))
  const idle = (all?.items ?? []).filter((category) => !used.has(category.id))

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:items-start">
      <Figures title={t('categoryFigures.expenses')} entries={expenses?.categories ?? []} barClassName="bg-negative/70" />
      <Figures title={t('categoryFigures.income')} entries={income?.categories ?? []} barClassName="bg-positive/70" valueClassName="text-positive" />
      {used.size === 0 && <p className="list-group px-4 py-3.5 text-sm text-muted-foreground">{t('categoryFigures.nothing')}</p>}
      {idle.length > 0 && (
        <details className="list-group group md:col-span-2">
          <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3.5 text-[15px] font-semibold">
            {t('categoryFigures.idle', { count: idle.length })}
            <span className="text-sm font-normal text-muted-foreground group-open:hidden">{t('categoryFigures.show')}</span>
          </summary>
          <div className="divide-y divide-border/70 border-t border-border/70">
            {idle.map((category) => (
              <MobileListRow key={category.id} title={category.name} chevron onClick={() => navigate(`/categories/${category.id}`)} />
            ))}
          </div>
        </details>
      )}
    </div>
  )
}
