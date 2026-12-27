import { useLocation } from 'react-router-dom'
import NotificationBell from './NotificationBell'
import TimeframeSelector from '@/components/TimeframeSelector'
import QuickAddButton from '@/components/QuickAddButton'
import HideAmountsButton from '@/components/HideAmountsButton'
import SearchBox from '@/components/layout/SearchBox'
import { showsPeriod } from '@/components/layout/mobile-nav'

export default function Header() {
  // Only on the pages whose figures follow it, as on phones.
  const periodShown = showsPeriod(useLocation().pathname)


  return (
    <header className="flex h-16 items-center justify-between border-b bg-background px-6">
      {/* The period first, where the page's figures are read from; the search box gives up width first. */}
      <div className="flex min-w-0 flex-1 items-center gap-4 pr-3">
        {periodShown && <TimeframeSelector />}
        <SearchBox className="ml-auto w-full max-w-80" />
      </div>

      <div className="flex items-center gap-3">
        <HideAmountsButton />

        <NotificationBell />

        <QuickAddButton />
      </div>
    </header>
  )
}
