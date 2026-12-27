import { ArrowDown, ArrowUp } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { TableHead } from '@/components/ui/table'
import type { ListSort } from '@/hooks/use-list-sort'
import { cn } from '@/lib/utils'

interface SortableHeadProps {
  column: 'date' | 'amount'
  label: string
  sort: ListSort
  onSort: (sort: ListSort) => void
  className?: string
}

/**
 * A table column title that orders the list by that column: a click sorts by
 * it (largest or newest first), another click turns the order round.
 */
export default function SortableHead({ column, label, sort, onSort, className }: SortableHeadProps) {
  const { t } = useTranslation()
  const active = sort.startsWith(column)
  const descending = sort.endsWith('desc')
  const next: ListSort = active && descending ? `${column}_asc` : `${column}_desc`
  const Arrow = active && !descending ? ArrowUp : ArrowDown

  return (
    <TableHead className={className} aria-sort={active ? (descending ? 'descending' : 'ascending') : 'none'}>
      <button
        type="button"
        onClick={() => onSort(next)}
        title={t(`listSort.${next}`)}
        className={cn(
          'group inline-flex items-center gap-1 rounded-sm transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          className?.includes('text-right') && 'flex-row-reverse',
          active && 'text-foreground'
        )}
      >
        {label}
        <Arrow className={cn('h-3.5 w-3.5 transition-opacity', active ? 'opacity-100' : 'opacity-0 group-hover:opacity-50')} />
      </button>
    </TableHead>
  )
}
