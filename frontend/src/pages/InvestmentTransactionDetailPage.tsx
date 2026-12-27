import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Pencil, Trash2, CalendarClock, Copy } from 'lucide-react'
import PageHeader from '@/components/PageHeader'
import PageActions from '@/components/PageActions'
import { DetailLayout } from '@/components/TransactionDetail'
import { Skeleton } from '@/components/ui/skeleton'
import {
  useDeleteInvestmentTransaction,
  useInvestmentTransaction,
  useInvestmentTransactionAuditLog,
} from '@/hooks/use-investment-transactions'
import { handleApiError } from '@/lib/error-handler'
import { formatDateTime, formatMoney, formatTime24h } from '@/lib/utils'
import LoadFailed from '@/components/LoadFailed'
import HistoryCard from '@/components/HistoryCard'
import { isEmptyValue } from '@/lib/audit-log'
import ConfirmDialog from '@/components/ConfirmDialog'
import { TradeFields, TradeSummary } from '@/components/TransactionDetailParts'

const basePath = '/transactions/investments'

const HISTORY_FIELD_KEYS = new Set([
  'description',
  'account',
  'instrument',
  'type',
  'quantity',
  'unitPrice',
  'amount',
  'fees',
  'taxes',
  'occurredAt',
  'notes',
])

/** The trade's history, as every record's (HistoryCard). */
function InvestmentTransactionHistoryCard({ transactionId }: { transactionId: string }) {
  const { t } = useTranslation()
  const { data: entries, isLoading } = useInvestmentTransactionAuditLog(transactionId)

  const formatValue = (field: string, value: unknown): string | null => {
    if (isEmptyValue(value)) return null
    if (field === 'occurredAt') return `${formatDateTime(String(value))} · ${formatTime24h(String(value))}`
    if (field === 'unitPrice' || field === 'amount' || field === 'fees' || field === 'taxes')
      return formatMoney(String(value), null)
    if (field === 'type') return t(`investmentTransactions.type_${String(value)}`)
    return String(value)
  }

  return (
    <HistoryCard
      entries={entries}
      isLoading={isLoading}
      createdLabel={t('investmentTransactionDetail.historyCreated')}
      fieldLabel={(field) =>
        HISTORY_FIELD_KEYS.has(field) ? t(`investmentTransactionDetail.historyField.${field}`) : field
      }
      formatValue={formatValue}
    />
  )
}

export default function InvestmentTransactionDetailPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { id } = useParams<{ id: string }>()
  const { data: transaction, isLoading, error, refetch } = useInvestmentTransaction(id ?? '')
  const deleteTransaction = useDeleteInvestmentTransaction()
  const [confirmDelete, setConfirmDelete] = useState(false)

  const handleConfirmDelete = async () => {
    if (!transaction) return
    try {
      await deleteTransaction.mutateAsync(transaction.id)
      // Back to wherever the user came from (e.g. an account's page); a URL opened directly has no in-app history.
      if (location.key === 'default') {
        navigate(basePath)
      } else {
        navigate(-1)
      }
    } catch (error) {
      toast.error(handleApiError(error))
    }
  }

  if (!transaction && error) {
    return <LoadFailed error={error} onRetry={() => void refetch()} />
  }

  if (isLoading || !transaction) {
    return (
      <div className="space-y-6">
        <PageHeader title={t('investmentTransactionDetail.title')} />
        <div className="space-y-5">
          <Skeleton className="h-12 w-12 rounded-2xl" />
          <Skeleton className="h-11 w-48" />
          <Skeleton className="h-28 w-full rounded-[20px]" />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={transaction.description ?? transaction.instrumentName}
        compactActions
        actions={
          <PageActions
            actions={[
              {
                label: t('common.edit'),
                icon: Pencil,
                primary: true,
                onClick: () => navigate(`${basePath}/${transaction.id}/edit`),
              },
              {
                label: t('transactionsCommon.clone'),
                icon: Copy,
                onClick: () => navigate(`${basePath}/new?cloneFrom=${transaction.id}`),
              },
              ...(transaction.type === 'buy' && !transaction.recurringId
                ? [{ label: t('recurring.makePlan'), icon: CalendarClock, onClick: () => navigate(`/transactions/recurring/new?kind=purchase&fromTrade=${transaction.id}`) }]
                : []),
              { label: t('common.delete'), icon: Trash2, destructive: true, onClick: () => setConfirmDelete(true) },
            ]}
          />
        }
      />

      <DetailLayout summary={<TradeSummary trade={transaction} />} fields={<TradeFields trade={transaction} />} />

      <InvestmentTransactionHistoryCard transactionId={transaction.id} />

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t('investmentTransactions.deleteConfirmTitle')}
        description={t('investmentTransactions.deleteConfirmDescription')}
        onConfirm={handleConfirmDelete}
        pending={deleteTransaction.isPending}
      />
    </div>
  )
}
