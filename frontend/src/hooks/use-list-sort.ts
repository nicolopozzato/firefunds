import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'

export type ListSort = 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'
export const LIST_SORTS: ListSort[] = ['date_desc', 'date_asc', 'amount_desc', 'amount_asc']

/**
 * How a list of transactions is ordered, kept in the URL (`?sort=`) so going
 * back from a row returns to the same order; newest first when not given.
 * Changing it goes back to the first page.
 */
export function useListSort(): [ListSort, (sort: ListSort) => void] {
  const [searchParams, setSearchParams] = useSearchParams()
  const value = searchParams.get('sort')
  const sort = LIST_SORTS.includes(value as ListSort) ? (value as ListSort) : 'date_desc'

  const setSort = useCallback(
    (next: ListSort) =>
      setSearchParams(
        (current) => {
          const params = new URLSearchParams(current)
          if (next === 'date_desc') params.delete('sort')
          else params.set('sort', next)
          params.delete('page')
          return params
        },
        { replace: true }
      ),
    [setSearchParams]
  )

  return [sort, setSort]
}

/** Whether rows in this order go by day, so a list can group them under each day. */
export function sortsByDay(sort: ListSort): boolean {
  return sort === 'date_desc' || sort === 'date_asc'
}
