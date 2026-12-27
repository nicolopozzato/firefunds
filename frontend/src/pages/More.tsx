import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Banknote, CalendarClock, ChevronRight, FileBarChart, FileUp, LogOut, Settings, ShoppingCart, Smartphone, Tag, Tags } from 'lucide-react'
import SettingsList from '@/components/SettingsList'
import { useAuth } from '@/contexts/AuthContext'
import { getFullName } from '@/types/auth'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { UpdateRow } from '@/components/UpdateNotice'

/**
 * The bottom bar's "More" tab on phones: everything the sidebar and the
 * header's user menu offer that has no tab of its own.
 */
export default function More() {
  const { t } = useTranslation()
  const { user, logout } = useAuth()

  const initials = user ? `${user.firstName[0] ?? ''}${user.lastName[0] ?? ''}`.toUpperCase() : 'U'

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="page-title">{t('navigation.more')}</h1>

      <UpdateRow />

      <Link to="/preferences?tab=account" className="list-group flex items-center gap-4 p-4 transition-colors active:bg-accent">
        <Avatar className="h-12 w-12">
          <AvatarFallback className="bg-foreground/10 text-base font-semibold text-foreground">{initials}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate font-medium">{user ? getFullName(user) : ''}</p>
            {user?.isAdmin && <Badge variant="secondary" className="text-xs">{t('common.admin')}</Badge>}
          </div>
          <p className="truncate text-sm text-muted-foreground">{user?.email}</p>
        </div>
        <ChevronRight className="h-4 w-4 text-muted-foreground/60" />
      </Link>

      <SettingsList
        title={t('more.analysis')}
        entries={[{ label: t('navigation.reports'), href: '/reports', icon: FileBarChart }]}
      />

      <SettingsList
        title={t('more.organise')}
        entries={[
          { label: t('navigation.recurringTransactions'), href: '/transactions/recurring', icon: CalendarClock },
          { label: t('navigation.categories'), href: '/categories', icon: Tag },
          { label: t('navigation.tags'), href: '/tags', icon: Tags },
          { label: t('navigation.expenseAccounts'), href: '/accounts/expense', icon: ShoppingCart },
          { label: t('navigation.revenueAccounts'), href: '/accounts/revenue', icon: Banknote },
        ]}
      />

      <SettingsList
        title={t('more.incoming')}
        entries={[
          { label: t('navigation.importCsv'), href: '/transactions/import', icon: FileUp },
          { label: t('sources.title'), href: '/sources', icon: Smartphone },
        ]}
      />

      <SettingsList entries={[{ label: t('preferences.title'), href: '/preferences', icon: Settings }]} />

      <button
        type="button"
        onClick={logout}
        className="flex w-full items-center justify-center gap-2 list-group px-4 py-3 text-sm font-medium text-destructive transition-colors active:bg-accent"
      >
        <LogOut className="h-4 w-4" />
        {t('auth.logout')}
      </button>

      <p className="text-center text-xs text-muted-foreground/60">
        FireFunds <span className="text-[10px]">v{__APP_VERSION__}</span>
      </p>
    </div>
  )
}
