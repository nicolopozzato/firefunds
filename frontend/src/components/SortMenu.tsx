import { useTranslation } from 'react-i18next'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { LIST_SORTS, type ListSort } from '@/hooks/use-list-sort'

/** Phones: how the list is ordered, a small control above it (the tables' column titles do it on larger screens). */
export default function SortMenu({ sort, onSort }: { sort: ListSort; onSort: (sort: ListSort) => void }) {
  const { t } = useTranslation()
  return (
    <div className="flex justify-end">
      <Select value={sort} onValueChange={(value) => onSort(value as ListSort)}>
        <SelectTrigger aria-label={t('listSort.title')} className="h-9 w-auto gap-1.5 border-0 bg-transparent px-2 text-[0.8125rem] text-muted-foreground shadow-none">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {LIST_SORTS.map((value) => (
            <SelectItem key={value} value={value}>
              {t(`listSort.${value}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
