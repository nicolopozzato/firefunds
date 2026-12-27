import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { CalendarClock, Pencil, Trash2, Copy } from 'lucide-react'
import PageHeader from '@/components/PageHeader'
import PageActions from '@/components/PageActions'
import { DetailLayout } from '@/components/TransactionDetail'
import { Skeleton } from '@/components/ui/skeleton'
import { useTransaction, useDeleteTransaction, useTransactionAuditLog } from '@/hooks/use-transactions'
import { handleApiError } from '@/lib/error-handler'
import { formatDateTime, formatMoney, formatTime24h } from '@/lib/utils'
import { useState } from 'react'
import HistoryCard from '@/components/HistoryCard'
import { isEmptyValue } from '@/lib/audit-log'
import LoadFailed from '@/components/LoadFailed'
import ConfirmDialog from '@/components/ConfirmDialog'
import { TransactionFields, TransactionSummary } from '@/components/TransactionDetailParts'

const HISTORY_FIELD_KEYS = new Set([
  'description',
  'sourceAccount',
  'destinationAccount',
  'occurredAt',
  'amount',
  'currency',
  'destinationAmount',
  'foreignAmount',
  'foreignCurrency',
  'category',
  'tags',
  'notes',
])

/** The transaction's history, as every record's (HistoryCard). */
function TransactionHistoryCard({ transactionId }: { transactionId: string }) {
  const { t } = useTranslation()
  const { data: entries, isLoading } = useTransactionAuditLog(transactionId)

  const formatValue = (field: string, value: unknown): string | null => {
    // The missing side of a transaction is "—", as on the page.
    if ((field === 'sourceAccount' || field === 'destinationAccount') && value === null) return '—'
    if (isEmptyValue(value)) return null
    if (field === 'occurredAt') return `${formatDateTime(String(value))} · ${formatTime24h(String(value))}`
    if (field === 'amount' || field === 'destinationAmount' || field === 'foreignAmount') return formatMoney(String(value), null)
    if (Array.isArray(value)) return value.length > 0 ? value.join(', ') : null
    return String(value)
  }

  return (
    <HistoryCard
      entries={entries}
      isLoading={isLoading}
      createdLabel={t('transactionDetail.historyCreated')}
      fieldLabel={(field) => (HISTORY_FIELD_KEYS.has(field) ? t(`transactionDetail.historyField.${field}`) : field)}
      formatValue={formatValue}
    />
  )
}

export default function TransactionDetailPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { id } = useParams<{ id: string }>()
  const { data: transaction, isLoading, error, refetch } = useTransaction(id ?? '')
  const deleteTransaction = useDeleteTransaction()
  const [confirmDelete, setConfirmDelete] = useState(false)

  const handleConfirmDelete = async () => {
    if (!transaction) return
    try {
      await deleteTransaction.mutateAsync(transaction.id)
      // Back to wherever the user came from (e.g. an account's page); a URL opened directly has no in-app history.
      if (location.key === 'default') {
        navigate('/transactions')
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
        <PageHeader title={t('transactionDetail.title')} />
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
        title={transaction.description ?? t('transactionDetail.noDescription')}
        compactActions
        actions={
          <PageActions
            actions={[
              {
                label: t('common.edit'),
                icon: Pencil,
                primary: true,
                onClick: () => navigate(`/transactions/${transaction.id}/edit`),
              },
              {
                label: t('transactionsCommon.clone'),
                icon: Copy,
                onClick: () => navigate(`/transactions/new?cloneFrom=${transaction.id}`),
              },
              ...(transaction.recurringId
                ? []
                : [{ label: t('recurring.makeRecurring'), icon: CalendarClock, onClick: () => navigate(`/transactions/recurring/new?fromTransaction=${transaction.id}`) }]),
              { label: t('common.delete'), icon: Trash2, destructive: true, onClick: () => setConfirmDelete(true) },
            ]}
          />
        }
      />

      <DetailLayout summary={<TransactionSummary transaction={transaction} />} fields={<TransactionFields transaction={transaction} />} />

      <TransactionHistoryCard transactionId={transaction.id} />

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t('transactionsCommon.deleteConfirmTitle')}
        description={t('transactionsCommon.deleteConfirmDescription')}
        onConfirm={handleConfirmDelete}
        pending={deleteTransaction.isPending}
      />
    </div>
  )
}
