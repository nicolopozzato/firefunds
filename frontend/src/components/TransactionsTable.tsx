import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import PageHeader from '@/components/PageHeader'
import DraftInboxButton from '@/components/DraftInboxButton'
import TransactionList from '@/components/TransactionList'
import { useTimeframe } from '@/contexts/TimeframeContext'
import PieChart from '@/components/PieChart'
import PieChartSkeleton from '@/components/PieChartSkeleton'
import { useTransactions, useTransactionDistributions } from '@/hooks/use-transactions'
import PeriodTotals from '@/components/PeriodTotals'
import { TransactionSectionTabs } from '@/components/layout/SectionTabs'
import { useIsMobile } from '@/hooks/use-media-query'
import type { TransactionKind } from '@/types/transaction'
import { useKeepPageInRange, useListPage } from '@/hooks/use-list-page'
import { useListSort } from '@/hooks/use-list-sort'
import EmptyState from '@/components/EmptyState'
import LoadFailed from '@/components/LoadFailed'

interface TransactionsTableProps {
  kind: TransactionKind
  title: string
  description?: string
  emptyTitle: string
  emptyDescription: string
}

export default function TransactionsTable({
  kind,
  title,
  description,
  emptyTitle,
  emptyDescription,
}: TransactionsTableProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { timeframe } = useTimeframe()
  const isMobile = useIsMobile()
  const [sort] = useListSort()
  const { page, setPage } = useListPage([timeframe.from.getTime(), timeframe.to.getTime()])
  const { data, isLoading, isPlaceholderData, error, refetch } = useTransactions(kind, page, undefined, isMobile, sort)
  const loadError = data ? null : error
  useKeepPageInRange(page, setPage, isPlaceholderData ? undefined : data)
  const transactions = data?.items
  const { data: distributions } = useTransactionDistributions(kind)


  const newTransactionPath = kind === 'all' ? '/transactions/new' : `/transactions/new?type=${kind}`

  // Phones: the list comes first and the pies follow it, side by side in a row to swipe.
  const chartsClass = isMobile
    ? '-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&>*]:w-[calc(100%-1.5rem)] [&>*]:shrink-0 [&>*]:snap-center'
    : // Above the table up to wide screens, then a column beside it.
      'grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:order-last 2xl:grid-cols-1'

  const charts =
    (isLoading ? (
      <div className={chartsClass}>
        <PieChartSkeleton />
        <PieChartSkeleton />
        <PieChartSkeleton />
      </div>
    ) : (
      transactions &&
      transactions.length > 0 && (
        <div className={chartsClass}>
          <PieChart
            title={t('charts.categories')}
            entries={distributions?.categories ?? []}
            emptyLabel={t('charts.noData')}
          />
          <PieChart
            title={t('charts.sourceAccounts')}
            entries={distributions?.sourceAccounts ?? []}
            emptyLabel={t('charts.noData')}
            nullLabel="—"
          />
          <PieChart
            title={t('charts.destinationAccounts')}
            entries={distributions?.destinationAccounts ?? []}
            emptyLabel={t('charts.noData')}
            nullLabel="—"
          />
        </div>
      )
    ))

  return (
    <div className="space-y-4 md:space-y-6">
      <PageHeader
        title={title}
        description={description}
        compactActions
        actions={<DraftInboxButton />}
      />

      <PeriodTotals kind={kind} />

      <TransactionSectionTabs />


      <div className="grid grid-cols-1 gap-4 md:gap-6 2xl:grid-cols-[minmax(0,1fr)_26rem] 2xl:items-start">
      {charts}

      <div className="min-w-0">
      {loadError ? (
        <LoadFailed error={loadError} onRetry={() => void refetch()} canGoBack={false} />
      ) : (
        <TransactionList
          sortable
          data={data}
          isLoading={isLoading}
          onPageChange={setPage}
          empty={
            <EmptyState title={emptyTitle} description={emptyDescription} action={{ label: t('transactionsCommon.add'), onClick: () => navigate(newTransactionPath) }} />
          }
        />
      )}
      </div>
      </div>


    </div>
  )
}
