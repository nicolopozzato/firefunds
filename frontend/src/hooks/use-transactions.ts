import type { ListSort } from '@/hooks/use-list-sort'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { transactionsApi } from '@/lib/transactions-api'
import { listBounds, useTimeframe } from '@/contexts/TimeframeContext'
import type { CreateTransactionRequest, TransactionKind, TransactionListKind } from '@/types/transaction'
import { dataChanged } from '@/lib/data-changed'
import { offerUndo } from '@/lib/undo-delete'
import { usePagedQuery } from '@/hooks/use-paged-query'

/** The transactions in the selected period; every date with "All". */
export function useTransactions(kind: TransactionListKind, page = 1, accountId?: string, accumulate = false, sort: ListSort = 'date_desc') {
  const { timeframe } = useTimeframe()
  const { from, to } = listBounds(timeframe)

  return usePagedQuery({
    queryKey: ['transactions', kind, from, to, accountId ?? null, sort],
    fetchPage: (number) => transactionsApi.list(kind, from, to, number, undefined, accountId, undefined, sort),
    page,
    accumulate,
  })
}

/** A report cell's transactions: one category (or `none`) in one range; nothing while `filter` is null. */
export function useCategoryTransactions(
  filter: { kind: 'withdrawal' | 'deposit'; categoryId: string; from: string; to: string } | null,
  page: number,
  accumulate = false,
) {
  return usePagedQuery({
    queryKey: ['transactions', 'by-category', filter],
    fetchPage: (number) => transactionsApi.listByCategory(filter!.kind, filter!.categoryId, filter!.from, filter!.to, number),
    page,
    accumulate,
    enabled: filter !== null,
    // Never another cell's transactions while this one's load: those are not this list.
    keepPrevious: false,
  })
}

export function useTransactionDistributions(kind: TransactionKind, enabled = true) {
  const { timeframe } = useTimeframe()
  const from = format(timeframe.from, 'yyyy-MM-dd')
  const to = format(timeframe.to, 'yyyy-MM-dd')

  return useQuery({
    queryKey: ['transactions', 'distributions', kind, from, to],
    queryFn: () => transactionsApi.distributions(kind, from, to),
    enabled,
  })
}

export function useTransaction(id: string) {
  return useQuery({
    // The page shows its own error (LoadFailed).
    meta: { quietError: true },
    queryKey: ['transactions', 'detail', id],
    queryFn: () => transactionsApi.get(id),
    enabled: !!id,
  })
}

export function useTransactionAuditLog(id: string) {
  return useQuery({
    queryKey: ['transactions', 'audit-log', id],
    queryFn: () => transactionsApi.auditLog(id),
    enabled: !!id,
  })
}

export function useCreateTransaction() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateTransactionRequest) => transactionsApi.create(data),
    onSuccess: () => {
      void dataChanged(queryClient)
    },
  })
}

export function useUpdateTransaction() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: CreateTransactionRequest }) =>
      transactionsApi.update(id, data),
    onSuccess: () => {
      void dataChanged(queryClient)
    },
  })
}

/** While typing a new transaction's description (at least two characters): past ones to copy from. */
export function useDescriptionSuggestions(text: string) {
  const q = text.trim()
  return useQuery({
    queryKey: ['transactions', 'suggestions', q],
    queryFn: () => transactionsApi.suggestions(q),
    enabled: q.length >= 2,
    staleTime: 60_000,
  })
}

export function useBulkTransactions() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: transactionsApi.bulk,
    onSuccess: () => {
      void dataChanged(queryClient)
    },
  })
}

export function useDeleteTransaction() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => transactionsApi.remove(id),
    onSuccess: (_, id) => {
      void dataChanged(queryClient)
      offerUndo(queryClient, () => transactionsApi.restore(id))
    },
  })
}

/** What the list of the selected period adds up to, by kind (the totals under its title). */
export function useTransactionTotals(kind: TransactionListKind) {
  const { timeframe } = useTimeframe()
  const { from, to } = listBounds(timeframe)

  return useQuery({
    queryKey: ['transactions', 'totals', kind, from, to],
    queryFn: () => transactionsApi.totals(kind, from, to),
  })
}
