import { cn } from '@/lib/utils'

/**
 * FireFunds' mark: a flame on an ink square, the same in light and dark
 * mode (a faint edge keeps it apart from the dark page). public/icon.svg is
 * the same drawing.
 */
export default function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={cn('h-8 w-8 shrink-0 rounded-[25%] dark:ring-1 dark:ring-white/10', className)}>
      <rect width="64" height="64" rx="16" fill="#16161A" />
      <path d="M32 11c7 9 15 15 15 27a15 15 0 0 1-30 0c0-7 4-12 7-16 1 5 3 8 6 9-1-7 0-13 2-20z" fill="#E4572E" />
      <path d="M32 36c3 3 6 5 6 9a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 3 3 3z" fill="#F6F5F2" />
    </svg>
  )
}
