import { useQueries, type QueryKey } from '@tanstack/react-query'
import type { PaginatedResponse } from '@/types/pagination'

interface PagedQueryOptions<T> {
  /** The list's key without the page: each page is cached under it plus its number. */
  queryKey: QueryKey
  fetchPage: (page: number) => Promise<PaginatedResponse<T>>
  /** The page shown; with `accumulate`, how many pages are loaded. */
  page: number
  /**
   * Pages 1 to `page` one after the other (phones: the list grows as it
   * scrolls). Each page is its own cached query, so coming back to `?page=3`
   * shows the three pages again without loading them.
   */
  accumulate?: boolean
  enabled?: boolean
  /** One page at a time, the page before stays on screen while the next loads (default). */
  keepPrevious?: boolean
}

export interface PagedQueryResult<T> {
  /** With `accumulate`, the loaded pages together: `page` is how many, `items` all of them. */
  data: PaginatedResponse<T> | undefined
  isLoading: boolean
  isPlaceholderData: boolean
  /** A further page is on its way. */
  isLoadingMore: boolean
  error: Error | null
  refetch: () => Promise<unknown>
}

/** A paginated list, one page at a time or, on phones, all pages so far together. */
export function usePagedQuery<T>({ queryKey, fetchPage, page, accumulate = false, enabled = true, keepPrevious = true }: PagedQueryOptions<T>): PagedQueryResult<T> {
  const pages = accumulate ? Array.from({ length: Math.max(1, page) }, (_, index) => index + 1) : [page]

  return useQueries({
    queries: pages.map((number) => ({
      queryKey: [...queryKey, number],
      queryFn: () => fetchPage(number),
      enabled,
      // One page at a time: the page before stays on screen while the next loads.
      placeholderData: accumulate || !keepPrevious ? undefined : (previous: PaginatedResponse<T> | undefined) => previous,
    })),
    combine: (results) => {
      const loaded: PaginatedResponse<T>[] = []
      for (const result of results) {
        if (!result.data) break
        loaded.push(result.data)
      }
      const first = loaded[0]
      const data: PaginatedResponse<T> | undefined = !first
        ? undefined
        : accumulate
          ? { items: loaded.flatMap((response) => response.items), total: first.total, pageSize: first.pageSize, page: loaded.length }
          : first
      return {
        data,
        isLoading: !first && results.some((result) => result.isLoading),
        isPlaceholderData: results.some((result) => result.isPlaceholderData),
        isLoadingMore: accumulate && loaded.length > 0 && loaded.length < results.length,
        error: results.find((result) => result.error)?.error ?? null,
        refetch: () => Promise.all(results.map((result) => result.refetch())),
      }
    },
  })
}
