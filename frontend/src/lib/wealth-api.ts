import { api } from './api'
import type { Wealth } from '@/types/wealth'

export const wealthApi = {
  /** Today's net worth in three groups: to spend, set aside, invested. */
  async get(): Promise<Wealth> {
    const response = await api.get<Wealth>('/api/wealth')
    return response.data
  },
}
