import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRightLeft, House, Menu, Plus, Landmark, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import QuickAddDrawer from './QuickAddDrawer'
import { TAB_ROOT, isFormPage, isTabPage, tabOf, type MobileTab } from './mobile-nav'

interface TabButtonProps {
  label: string
  icon: LucideIcon
  active: boolean
  onClick: () => void
}

function TabButton({ label, icon: Icon, active, onClick }: TabButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] tracking-tight transition-colors',
        active ? 'bg-foreground/10 font-semibold text-foreground' : 'font-medium text-muted-foreground active:text-foreground'
      )}
    >
      <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.25 : 1.75} />
      {label}
    </button>
  )
}

/**
 * Phone navigation: a floating capsule with four tabs and, beside it, the
 * round button that adds a transaction. A tab reopens the sub-page last seen in it (e.g. Withdrawals);
 * tapping the tab already open goes back to its first page. Form pages hide
 * it: their Save bar sits at the bottom instead.
 */
export default function BottomNav() {
  const { t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const lastPageOfTab = useRef<Partial<Record<MobileTab, string>>>({})

  const currentTab = tabOf(location.pathname)

  useEffect(() => {
    if (isTabPage(location.pathname)) {
      lastPageOfTab.current[tabOf(location.pathname)] = location.pathname + location.search
    }
  }, [location.pathname, location.search])

  // The current tab again: its first page, or the top of it when already there (as apps do), without
  // adding to the history.
  const openTab = (tab: MobileTab) => {
    if (tab !== currentTab) {
      navigate(lastPageOfTab.current[tab] ?? TAB_ROOT[tab])
    } else if (location.pathname + location.search === TAB_ROOT[tab]) {
      document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' })
    } else {
      navigate(TAB_ROOT[tab], { replace: true })
    }
  }

  const tabs: { tab: MobileTab; label: string; icon: LucideIcon }[] = [
    { tab: 'home', label: t('navigation.home'), icon: House },
    { tab: 'transactions', label: t('navigation.transactions'), icon: ArrowRightLeft },
    { tab: 'wealth', label: t('navigation.wealth'), icon: Landmark },
    { tab: 'more', label: t('navigation.more'), icon: Menu },
  ]

  return (
    <>
      <nav
        aria-label={t('navigation.main')}
        className={cn(
          'fixed bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] left-[calc(env(safe-area-inset-left)+0.75rem)] right-[calc(env(safe-area-inset-right)+0.75rem)] z-40 flex items-center gap-2 md:hidden',
          // Hidden, not unmounted, so the tabs keep the sub-page they last showed.
          isFormPage(location.pathname) && 'hidden'
        )}
      >
        <div className="glass-bar glass-capsule grid h-[60px] flex-1 grid-cols-4 rounded-full p-1">
          {tabs.map(({ tab, label, icon }) => (
            <TabButton key={tab} label={label} icon={icon} active={currentTab === tab} onClick={() => openTab(tab)} />
          ))}
        </div>
        <button
          type="button"
          onClick={() => setQuickAddOpen(true)}
          aria-label={t('quickAdd.title')}
          className="flex h-[60px] w-[60px] flex-none items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_10px_30px_hsl(0_0%_0%/0.25)] transition-transform active:scale-95"
        >
          <Plus className="h-[26px] w-[26px]" strokeWidth={2.4} />
        </button>
      </nav>

      <QuickAddDrawer open={quickAddOpen} onOpenChange={setQuickAddOpen} />
    </>
  )
}
