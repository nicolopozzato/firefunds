import { useRef } from 'react'
import { useSelectedInView } from '@/hooks/use-selected-in-view'
import { cn } from '@/lib/utils'

export interface SegmentedOption<T extends string> {
  value: T
  label: string
}

interface SegmentedControlProps<T extends string> {
  /** The group's accessible name (not shown). */
  label: string
  options: SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
  /**
   * Across the whole width, compact (phones): the options share the row, and
   * it scrolls sideways only if they still don't fit.
   */
  fill?: boolean
  /** See useSelectedInView: for a control rebuilt on every choice. */
  scrollMemoryKey?: string
}

/**
 * A single choice among a few options, as segments in one box: the period of
 * an instrument's price chart, the transaction lists on phones.
 */
export default function SegmentedControl<T extends string>({ label, options, value, onChange, fill, scrollMemoryKey }: SegmentedControlProps<T>) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  useSelectedInView(scrollerRef, value, scrollMemoryKey)

  return (
    <div ref={scrollerRef} className="max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <div
        role="radiogroup"
        aria-label={label}
        className={cn(
          'items-center rounded-full bg-muted p-1',
          fill ? 'flex w-full min-w-max gap-0.5' : 'inline-flex gap-1'
        )}
      >
        {options.map((option) => {
          const isActive = option.value === value
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={isActive}
              onClick={() => onChange(option.value)}
              className={cn(
                'whitespace-nowrap rounded-full py-1 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                // Phones: at least 44px with the box around it, a finger's size.
                fill ? 'flex-auto px-2 text-[0.8125rem] max-md:min-h-9' : 'px-3 text-sm max-md:min-h-9',
                isActive ? 'bg-card font-semibold text-foreground shadow-sm dark:bg-accent' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
