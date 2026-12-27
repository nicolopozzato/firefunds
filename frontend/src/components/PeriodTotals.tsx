import { useTranslation } from 'react-i18next'
import { useAuth } from '@/contexts/AuthContext'
import { useTransactionTotals } from '@/hooks/use-transactions'
import { currencySymbolFor, formatMoney } from '@/lib/utils'
import type { TransactionKind } from '@/types/transaction'

/**
 * Under a list's title: what came in and went out in the selected period
 * (or what moved, for transfers), so the list says what it adds up to.
 */
export default function PeriodTotals({ kind }: { kind: TransactionKind | 'all' }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { data } = useTransactionTotals(kind)
  if (!data) return <div className="h-5" aria-hidden />

  const currency = user ? currencySymbolFor(user.currency) : null
  const figures = [
    kind !== 'transfer' && kind !== 'withdrawal' && { key: 'in', label: t('transactionsCommon.totalIn'), amount: data.deposit, className: 'text-positive' },
    kind !== 'transfer' && kind !== 'deposit' && { key: 'out', label: t('transactionsCommon.totalOut'), amount: data.withdrawal, className: '' },
    kind === 'transfer' && { key: 'moved', label: t('transactionsCommon.totalMoved'), amount: data.transfer, className: '' },
  ].filter((figure) => figure !== false)

  return (
    <p className="flex flex-wrap gap-x-5 gap-y-1 px-1 text-sm text-muted-foreground">
      {figures.map((figure) => (
        <span key={figure.key}>
          {figure.label} <span className={`font-semibold tabular-nums text-foreground ${figure.className}`}>{formatMoney(figure.amount, currency)}</span>
        </span>
      ))}
    </p>
  )
}
