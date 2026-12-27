import { Skeleton } from '@/components/ui/skeleton'

interface FormSkeletonProps {
  fieldCount?: number
}

/** While a form loads: its rows, as the form lays them out (`FormRowGroup`). */
export default function FormSkeleton({ fieldCount = 4 }: FormSkeletonProps) {
  return (
    <div className="space-y-5">
      <div className="list-group divide-y divide-border/70">
        {Array.from({ length: fieldCount }).map((_, i) => (
          <div key={i} className="flex min-h-14 items-center justify-between gap-3 px-4">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-32" />
          </div>
        ))}
      </div>
      <div className="flex justify-end gap-2">
        <Skeleton className="h-10 w-24 rounded-full" />
      </div>
    </div>
  )
}
