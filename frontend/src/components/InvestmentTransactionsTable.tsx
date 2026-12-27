import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { MoreHorizontal, Pencil, Trash2, Copy } from 'lucide-react'
import KindChip from '@/components/KindChip'
import PageHeader from '@/components/PageHeader'
import DraftInboxButton from '@/components/DraftInboxButton'
import Pagination from '@/components/Pagination'
import { useTimeframe } from '@/contexts/TimeframeContext'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import DateWithTime from '@/components/DateWithTime'
import PieChart from '@/components/PieChart'
import PieChartSkeleton from '@/components/PieChartSkeleton'
import TableSkeleton from '@/components/TableSkeleton'
import {
  useInvestmentTransactions,
  useInvestmentTransactionDistributions,
  useDeleteInvestmentTransaction,
} from '@/hooks/use-investment-transactions'
import { handleApiError } from '@/lib/error-handler'
import SwipeRow from '@/components/SwipeRow'
import SortableHead from '@/components/SortableHead'
import SortMenu from '@/components/SortMenu'
import { sortsByDay, useListSort } from '@/hooks/use-list-sort'
import LoadMore from '@/components/LoadMore'
import { cn, currencySymbolFor, formatMoney, formatShortDate } from '@/lib/utils'
import type { InvestmentTransaction } from '@/types/investment'
import { TransactionSectionTabs } from '@/components/layout/SectionTabs'
import { MobileListCard, MobileListRow, MobileListSection, MobileListSkeleton } from '@/components/MobileList'
import { useIsMobile } from '@/hooks/use-media-query'
import ListWithDetail from '@/components/DetailPanel'
import { isOpenRow, useDetailPanel } from '@/hooks/use-detail-panel'
import { groupByDay, useDayLabel } from '@/hooks/use-day-groups'
import { useKeepPageInRange, useListPage } from '@/hooks/use-list-page'
import EmptyState from '@/components/EmptyState'
import ConfirmDialog from '@/components/ConfirmDialog'
import LoadFailed from '@/components/LoadFailed'

const basePath = '/transactions/investments'

/** A sale brings money back: green, as money coming in; a purchase in the text colour. */
function amountClass(transaction: InvestmentTransaction): string | undefined {
  return transaction.type === 'sell' ? 'text-positive' : undefined
}

function signedTotal(transaction: InvestmentTransaction): number {
  return transaction.type === 'buy' ? -Number(transaction.totalAmount) : Number(transaction.totalAmount)
}

export default function InvestmentTransactionsTable() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { timeframe } = useTimeframe()
  const isMobile = useIsMobile()
  const panel = useDetailPanel()
  const dayLabel = useDayLabel()
  const [sort, setSort] = useListSort()
  const byDay = sortsByDay(sort)
  const { page, setPage } = useListPage([timeframe.from.getTime(), timeframe.to.getTime()])
  const { data, isLoading, isPlaceholderData, error, refetch } = useInvestmentTransactions(page, undefined, undefined, isMobile, sort)
  const loadError = data ? null : error
  useKeepPageInRange(page, setPage, isPlaceholderData ? undefined : data)
  const transactions = data?.items
  const { data: distributions } = useInvestmentTransactionDistributions()
  const deleteTransaction = useDeleteInvestmentTransaction()
  const [transactionToDelete, setTransactionToDelete] = useState<InvestmentTransaction | null>(null)


  // From a swipe: at once, the toast offers to undo it.
  const remove = (transaction: InvestmentTransaction) =>
    deleteTransaction.mutate(transaction.id, { onError: (error) => toast.error(handleApiError(error)) })

  const handleConfirmDelete = async () => {
    if (!transactionToDelete) return
    try {
      await deleteTransaction.mutateAsync(transactionToDelete.id)
      setTransactionToDelete(null)
    } catch (error) {
      toast.error(handleApiError(error))
    }
  }

  // Phones: the list comes first and the pies follow it, side by side in a row to swipe.
  const chartsClass = isMobile
    ? '-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&>*]:w-[calc(100%-1.5rem)] [&>*]:shrink-0 [&>*]:snap-center'
    : // Above the table up to wide screens, then a column beside it (as the transactions).
      'grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:order-last 2xl:grid-cols-1'

  const charts = (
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
                title={t('charts.instrumentTypes')}
                entries={(distributions?.instrumentTypes ?? []).map((entry) => ({
                  ...entry,
                  name: t(`investmentInstruments.type_${entry.id}`),
                }))}
                emptyLabel={t('charts.noData')}
              />
              <PieChart
                title={t('charts.instruments')}
                entries={distributions?.instruments ?? []}
                emptyLabel={t('charts.noData')}
              />
              <PieChart
                title={t('charts.accounts')}
                entries={distributions?.accounts ?? []}
                emptyLabel={t('charts.noData')}
              />
            </div>
          )
        ))
  )

  const mobileList = isLoading ? (
    <MobileListSkeleton />
  ) : !transactions || transactions.length === 0 ? (
    <MobileListCard>
      <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t('investmentTransactions.empty')}</p>
    </MobileListCard>
  ) : (
    <div className="space-y-4">
      <SortMenu sort={sort} onSort={setSort} />
      {(byDay
        ? groupByDay(transactions, (transaction) => transaction.occurredAt).map((group) => ({ key: group.day, title: dayLabel(group.date), items: group.items }))
        : [{ key: 'all', title: null, items: transactions }]
      ).map((group) => (
        <MobileListSection key={group.key} title={group.title}>
          {group.items.map((transaction) => (
            <SwipeRow
              key={transaction.id}
              actions={[
                { label: t('common.edit'), icon: <Pencil />, onAction: () => navigate(`${basePath}/${transaction.id}/edit`) },
                { label: t('common.delete'), icon: <Trash2 />, destructive: true, onAction: () => remove(transaction) },
              ]}
            >
            <MobileListRow
              onClick={() => navigate(`${basePath}/${transaction.id}`)}
              leading={<KindChip kind="invest" />}
              title={transaction.instrumentTicker ?? transaction.instrumentName}
              subtitle={`${transaction.account.name} · ${transaction.quantity} × ${formatMoney(transaction.unitPrice, currencySymbolFor(transaction.unitPriceCurrency))}`}
              value={formatMoney(signedTotal(transaction), currencySymbolFor(transaction.currency))}
              valueClassName={amountClass(transaction)}
              valueDetail={byDay ? undefined : formatShortDate(transaction.occurredAt)}
            />
            </SwipeRow>
          ))}
        </MobileListSection>
      ))}
      <LoadMore data={data} onPageChange={setPage} />
    </div>
  )

  return (
    <div className="space-y-4 md:space-y-6">
      <PageHeader
        title={t('investmentTransactions.title')}
        compactActions
        actions={<DraftInboxButton />}
      />

      <TransactionSectionTabs />


      <div className="grid grid-cols-1 gap-4 md:gap-6 2xl:grid-cols-[minmax(0,1fr)_26rem] 2xl:items-start">
      {!isMobile && charts}

      <div className="min-w-0">
      {loadError ? (
        <LoadFailed error={loadError} onRetry={() => void refetch()} canGoBack={false} />
      ) : isMobile ? mobileList : (
      <ListWithDetail items={(transactions ?? []).map((transaction) => ({ kind: 'trade' as const, id: transaction.id }))}>
      <Card className="overflow-hidden">
        <CardContent className="p-0 sm:p-0">
          {isLoading ? (
            <Table className="table-fixed">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[34px] pl-4 pr-0.5" />
                  <TableHead className="w-[26%]">{t('investmentTransactions.instrument')}</TableHead>
                  <SortableHead column="amount" label={t('transactionsCommon.amount')} sort={sort} onSort={setSort} className="w-28 text-right" />
                  <SortableHead column="date" label={t('investmentTransactions.date')} sort={sort} onSort={setSort} className="w-28" />
                  <TableHead>{t('investmentTransactions.account')}</TableHead>
                  <TableHead className="w-28 text-right">{t('investmentTransactions.quantity')}</TableHead>
                  <TableHead className="w-28 text-right">{t('investmentTransactions.unitPrice')}</TableHead>
                  <TableHead className="hidden xl:table-cell w-24 text-right">{t('investmentTransactions.fees')}</TableHead>
                  <TableHead className="hidden xl:table-cell w-24 text-right">{t('investmentTransactions.taxes')}</TableHead>
                  <TableHead className="w-16"><span className="sr-only">{t('accountsCommon.actions')}</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableSkeleton
                columns={[
                  { cellClassName: 'pl-4 pr-0.5', skeletonClassName: 'h-4 w-4 rounded-full' },
                  { skeletonClassName: 'w-32' },
                  { cellClassName: 'text-right', skeletonClassName: 'ml-auto w-20' },
                  { skeletonClassName: 'w-24' },
                  { skeletonClassName: 'w-28' },
                  { cellClassName: 'text-right', skeletonClassName: 'ml-auto w-16' },
                  { cellClassName: 'text-right', skeletonClassName: 'ml-auto w-16' },
                  { cellClassName: 'hidden xl:table-cell text-right', skeletonClassName: 'ml-auto w-16' },
                  { cellClassName: 'hidden xl:table-cell text-right', skeletonClassName: 'ml-auto w-16' },
                  { cellClassName: 'text-right', skeletonClassName: 'ml-auto h-8 w-8 rounded-full' },
                ]}
              />
            </Table>
          ) : !transactions || transactions.length === 0 ? (
            <EmptyState title={t('investmentTransactions.empty')} description={t('investmentTransactions.emptyDescription')} action={{ label: t('investmentTransactions.add'), onClick: () => navigate(`${basePath}/new`) }} />
          ) : (
            <Table className="table-fixed">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[34px] pl-4 pr-0.5" />
                  <TableHead className="w-[26%]">{t('investmentTransactions.instrument')}</TableHead>
                  <SortableHead column="amount" label={t('transactionsCommon.amount')} sort={sort} onSort={setSort} className="w-28 text-right" />
                  <SortableHead column="date" label={t('investmentTransactions.date')} sort={sort} onSort={setSort} className="w-28" />
                  <TableHead>{t('investmentTransactions.account')}</TableHead>
                  <TableHead className="w-28 text-right">{t('investmentTransactions.quantity')}</TableHead>
                  <TableHead className="w-28 text-right">{t('investmentTransactions.unitPrice')}</TableHead>
                  <TableHead className="hidden xl:table-cell w-24 text-right">{t('investmentTransactions.fees')}</TableHead>
                  <TableHead className="hidden xl:table-cell w-24 text-right">{t('investmentTransactions.taxes')}</TableHead>
                  <TableHead className="w-16"><span className="sr-only">{t('accountsCommon.actions')}</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.map((transaction) => (
                  <TableRow
                    key={transaction.id}
                    className="cursor-pointer"
                    data-detail-id={`trade:${transaction.id}`}
                    data-state={isOpenRow(panel.current, 'trade', transaction.id) ? 'selected' : undefined}
                    onClick={() => panel.openRow({ kind: 'trade', id: transaction.id }, `${basePath}/${transaction.id}`)}
                  >
                    <TableCell className="pl-4 pr-0.5">
                      <KindChip kind="invest" size="sm" />
                    </TableCell>
                    <TableCell className="font-medium">
                      <span className="cell-text" title={transaction.instrumentName}>
                        {transaction.instrumentName}
                        {transaction.instrumentTicker && <span className="ml-1.5 text-xs text-muted-foreground">{transaction.instrumentTicker}</span>}
                      </span>
                    </TableCell>
                    <TableCell
                      className={cn('text-right font-medium tabular-nums', amountClass(transaction))}
                    >
                      {formatMoney(signedTotal(transaction), currencySymbolFor(transaction.currency))}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      <DateWithTime date={transaction.occurredAt} />
                    </TableCell>
                    <TableCell><span className="cell-text">{transaction.account.name}</span></TableCell>
                    <TableCell className="text-right tabular-nums">{transaction.quantity}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMoney(transaction.unitPrice, currencySymbolFor(transaction.unitPriceCurrency))}</TableCell>
                    <TableCell className="hidden xl:table-cell text-right tabular-nums">{formatMoney(transaction.fees)}</TableCell>
                    <TableCell className="hidden xl:table-cell text-right tabular-nums">{formatMoney(transaction.taxes)}</TableCell>
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" aria-label={t('common.moreActions')}>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => navigate(`${basePath}/${transaction.id}/edit`)}>
                            <Pencil className="mr-2 h-4 w-4" />
                            {t('common.edit')}
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => navigate(`${basePath}/new?cloneFrom=${transaction.id}`)}>
                            <Copy className="mr-2 h-4 w-4" />
                            {t('transactionsCommon.clone')}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={() => setTransactionToDelete(transaction)}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            {t('common.delete')}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
        {data && (
          <Pagination
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
            onPageChange={setPage}
          />
        )}
      </Card>
      </ListWithDetail>
      )}
      </div>
      </div>

      {isMobile && charts}


      <ConfirmDialog
        open={!!transactionToDelete}
        onOpenChange={(open) => !open && setTransactionToDelete(null)}
        title={t('investmentTransactions.deleteConfirmTitle')}
        description={t('investmentTransactions.deleteConfirmDescription')}
        onConfirm={handleConfirmDelete}
        pending={deleteTransaction.isPending}
      />
    </div>
  )
}
