import type { ListSort } from '@/hooks/use-list-sort'
import { usePagedQuery } from '@/hooks/use-paged-query'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { investmentTransactionsApi } from '@/lib/investment-transactions-api'
import { listBounds, useTimeframe } from '@/contexts/TimeframeContext'
import type { CreateInvestmentTransactionRequest } from '@/types/investment'
import { dataChanged } from '@/lib/data-changed'
import { offerUndo } from '@/lib/undo-delete'

/** The trades in the selected period; every date with "All". */
/** Phones join the pages loaded so far (`accumulate`), for a list that loads as it scrolls. */
export function useInvestmentTransactions(page = 1, accountId?: string, instrumentId?: string, accumulate = false, sort: ListSort = 'date_desc') {
  const { timeframe } = useTimeframe()
  const { from, to } = listBounds(timeframe)

  return usePagedQuery({
    queryKey: ['investment-transactions', from, to, accountId ?? null, instrumentId ?? null, sort],
    fetchPage: (number) => investmentTransactionsApi.list(number, undefined, accountId, instrumentId, from, to, sort),
    page,
    accumulate,
  })
}

export function useInvestmentTransactionDistributions(enabled = true) {
  const { timeframe } = useTimeframe()
  const from = format(timeframe.from, 'yyyy-MM-dd')
  const to = format(timeframe.to, 'yyyy-MM-dd')

  return useQuery({
    queryKey: ['investment-transactions', 'distributions', from, to],
    queryFn: () => investmentTransactionsApi.distributions(from, to),
    enabled,
  })
}

/** What the trade form offers under the description while it is typed (2 characters at least). */
export function useTradeDescriptionSuggestions(text: string) {
  const q = text.trim()
  return useQuery({
    queryKey: ['investment-transactions', 'suggestions', q],
    queryFn: () => investmentTransactionsApi.suggestions(q),
    enabled: q.length >= 2,
    staleTime: 60_000,
  })
}

export function useInvestmentTransaction(id: string) {
  return useQuery({
    // The page shows its own error (LoadFailed).
    meta: { quietError: true },
    queryKey: ['investment-transactions', 'detail', id],
    queryFn: () => investmentTransactionsApi.get(id),
    enabled: !!id,
  })
}

export function useInvestmentTransactionAuditLog(id: string) {
  return useQuery({
    queryKey: ['investment-transactions', 'audit-log', id],
    queryFn: () => investmentTransactionsApi.auditLog(id),
    enabled: !!id,
  })
}

export function useCreateInvestmentTransaction() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateInvestmentTransactionRequest) => investmentTransactionsApi.create(data),
    onSuccess: () => {
      void dataChanged(queryClient)
    },
  })
}

export function useUpdateInvestmentTransaction() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: CreateInvestmentTransactionRequest }) =>
      investmentTransactionsApi.update(id, data),
    onSuccess: () => {
      void dataChanged(queryClient)
    },
  })
}

export function useDeleteInvestmentTransaction() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => investmentTransactionsApi.remove(id),
    onSuccess: (_, id) => {
      void dataChanged(queryClient)
      offerUndo(queryClient, () => investmentTransactionsApi.restore(id))
    },
  })
}
