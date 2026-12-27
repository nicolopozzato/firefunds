import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { PaginatedResponse } from '@/types/pagination'

interface LoadMoreProps {
  /** The pages loaded so far, together (`page` = how many). */
  data: PaginatedResponse<unknown> | undefined
  onPageChange: (page: number) => void
}

/**
 * The end of a list that grows as it scrolls (phones): coming near it asks
 * for the next page. The button is there for whoever doesn't scroll (a
 * keyboard, a screen reader) and while the next page loads it turns into a
 * spinner.
 */
export default function LoadMore({ data, onPageChange }: LoadMoreProps) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)
  const hasMore = data !== undefined && data.items.length < data.total
  const next = (data?.page ?? 0) + 1
  // Asked once per page: the observer fires again while the page loads.
  const asked = useRef(0)
  if (data && data.page < asked.current - 1) asked.current = data.page

  const ask = () => {
    if (asked.current >= next) return
    asked.current = next
    onPageChange(next)
  }
  const askRef = useRef(ask)
  askRef.current = ask

  useEffect(() => {
    const element = ref.current
    if (!element || !hasMore) return
    const observer = new IntersectionObserver((entries) => entries.some((entry) => entry.isIntersecting) && askRef.current(), { rootMargin: '600px 0px' })
    observer.observe(element)
    return () => observer.disconnect()
  }, [hasMore, next])

  if (!hasMore) return null
  const loading = asked.current >= next

  return (
    <div ref={ref} className="flex justify-center py-3">
      {loading ? (
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-label={t('common.loading')} />
      ) : (
        <Button variant="ghost" size="sm" onClick={ask}>
          {t('common.loadMore')}
        </Button>
      )}
    </div>
  )
}
