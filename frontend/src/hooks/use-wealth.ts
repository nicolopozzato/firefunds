import { useQuery } from '@tanstack/react-query'
import { wealthApi } from '@/lib/wealth-api'

export function useWealth() {
  return useQuery({
    // The page shows its own error (LoadFailed).
    meta: { quietError: true },
    queryKey: ['wealth'],
    queryFn: () => wealthApi.get(),
  })
}
