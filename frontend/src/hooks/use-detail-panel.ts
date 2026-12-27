import { useCallback } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMediaQuery } from '@/hooks/use-media-query'

export type DetailKind = 'cash' | 'trade'

export interface DetailRef {
  kind: DetailKind
  id: string
}

/** Room for the panel over the list without hiding all of it; below it a row opens its page. */
export const DETAIL_PANEL_QUERY = '(min-width: 1024px)'

function parse(raw: string | null): DetailRef | null {
  if (!raw) return null
  const [kind, id] = raw.split(':')
  return (kind === 'cash' || kind === 'trade') && id ? { kind, id } : null
}

/**
 * The detail over a list of transactions on larger screens, kept in the URL
 * (`?detail=cash:<id>`, `trade:<id>`) so back and a reload keep it open.
 * Opening and closing replace the history entry: the list keeps its place.
 */
export function useDetailPanel() {
  const enabled = useMediaQuery(DETAIL_PANEL_QUERY)
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const current = enabled ? parse(params.get('detail')) : null

  const open = useCallback(
    (ref: DetailRef) =>
      setParams((p) => {
        p.set('detail', `${ref.kind}:${ref.id}`)
        return p
      }, { replace: true }),
    [setParams]
  )

  const close = useCallback(
    () =>
      setParams((p) => {
        p.delete('detail')
        return p
      }, { replace: true }),
    [setParams]
  )

  /** A row's click: beside the list when there is room, its own page otherwise. */
  const openRow = useCallback(
    (ref: DetailRef, path: string) => (enabled ? open(ref) : navigate(path)),
    [enabled, open, navigate]
  )

  return { enabled, current, open, close, openRow }
}

/** Whether this row is the one shown beside the list. */
export function isOpenRow(current: DetailRef | null, kind: DetailKind, id: string): boolean {
  return current !== null && current.kind === kind && current.id === id
}
