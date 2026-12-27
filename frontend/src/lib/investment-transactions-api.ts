import type { ListSort } from '@/hooks/use-list-sort'
import type { AuditLogEntry } from '@/types/audit-log'
import { api } from './api'
import type {
  CreateInvestmentTransactionRequest,
  InvestmentDistributions,
  InvestmentTransaction,
} from '@/types/investment'
import type { PaginatedResponse } from '@/types/pagination'

export const investmentTransactionsApi = {
  /** `from`/`to` (Y-m-d, both included) limit the list to a period; without them every trade is listed. */
  async list(
    page = 1,
    pageSize?: number,
    accountId?: string,
    instrumentId?: string,
    from?: string,
    to?: string,
    sort?: ListSort,
  ): Promise<PaginatedResponse<InvestmentTransaction>> {
    const response = await api.get<PaginatedResponse<InvestmentTransaction>>('/api/investment-transactions', {
      params: { page, pageSize, accountId, instrumentId, from, to, sort: sort === 'date_desc' ? undefined : sort },
    })
    return response.data
  },

  /** What a recurring purchase (PAC) bought, newest first. */
  async listByRecurring(recurringId: string, page = 1): Promise<PaginatedResponse<InvestmentTransaction>> {
    const response = await api.get<PaginatedResponse<InvestmentTransaction>>('/api/investment-transactions', {
      params: { recurringId, page },
    })
    return response.data
  },

  async distributions(from?: string, to?: string): Promise<InvestmentDistributions> {
    const response = await api.get<InvestmentDistributions>('/api/investment-transactions/distributions', {
      params: { from, to },
    })
    return response.data
  },

  async get(id: string): Promise<InvestmentTransaction> {
    const response = await api.get<InvestmentTransaction>(`/api/investment-transactions/${id}`)
    return response.data
  },

  /** Past trades with this text in their description, the latest of each: the form copies one picked. */
  async suggestions(q: string): Promise<InvestmentTransaction[]> {
    const response = await api.get<InvestmentTransaction[]>('/api/investment-transactions/suggestions', { params: { q } })
    return response.data
  },

  async create(data: CreateInvestmentTransactionRequest): Promise<InvestmentTransaction> {
    const response = await api.post<InvestmentTransaction>('/api/investment-transactions', data)
    return response.data
  },

  async update(id: string, data: CreateInvestmentTransactionRequest): Promise<InvestmentTransaction> {
    const response = await api.put<InvestmentTransaction>(`/api/investment-transactions/${id}`, data)
    return response.data
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/api/investment-transactions/${id}`)
  },

  /** Undo a delete made moments ago. */
  async restore(id: string): Promise<InvestmentTransaction> {
    const response = await api.post<InvestmentTransaction>(`/api/investment-transactions/${id}/restore`)
    return response.data
  },

  async auditLog(id: string): Promise<AuditLogEntry[]> {
    const response = await api.get<AuditLogEntry[]>(`/api/investment-transactions/${id}/audit-log`)
    return response.data
  },
}
