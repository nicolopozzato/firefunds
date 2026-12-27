import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import { ArrowUpCircle, Keyboard, LogOut, Settings, ShieldCheck } from 'lucide-react'
import { ShortcutsDialog } from '@/components/layout/KeyboardShortcuts'
import { useAuth } from '@/contexts/AuthContext'
import { getFullName } from '@/types/auth'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { useAvailableUpdate } from '@/hooks/use-admin'
import { cn } from '@/lib/utils'

/** Who is signed in, at the bottom of the sidebar: their account, settings, administration, log out. */
export default function UserMenu({ collapsed }: { collapsed: boolean }) {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const update = useAvailableUpdate()
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const initials = user ? `${user.firstName[0] ?? ''}${user.lastName[0] ?? ''}`.toUpperCase() : 'U'

  return (
    <>
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={user ? getFullName(user) : undefined}
          className={cn(
            'flex w-full items-center gap-3 rounded-xl text-left transition-colors hover:bg-accent/60',
            collapsed ? 'justify-center p-1.5' : 'px-2.5 py-2'
          )}
        >
          <span className="relative shrink-0">
            <Avatar className="h-9 w-9">
              <AvatarFallback className="bg-foreground/10 text-sm font-semibold text-foreground">{initials}</AvatarFallback>
            </Avatar>
            {update && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-info ring-2 ring-background" />}
          </span>
          {!collapsed && (
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{user ? getFullName(user) : ''}</span>
              <span className="block truncate text-xs text-muted-foreground">{user?.email}</span>
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side={collapsed ? 'right' : 'top'} align={collapsed ? 'end' : 'start'} className="w-64">
        {/* Who is signed in: opens their account (name, email, password). */}
        <DropdownMenuItem onClick={() => navigate('/preferences?tab=account')} className="flex-col items-start gap-1">
          <div className="flex items-center gap-2">
            <p className="text-sm font-medium">{user ? getFullName(user) : ''}</p>
            {user?.isAdmin && (
              <Badge variant="secondary" className="text-xs">{t('common.admin')}</Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {user?.email}
          </p>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => navigate('/preferences')}>
          <Settings className="mr-2 h-4 w-4" />
          {t('preferences.title')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setShortcutsOpen(true)}>
          <Keyboard className="mr-2 h-4 w-4" />
          {t('keyboardShortcuts.title')}
          <kbd className="ml-auto font-mono text-xs text-muted-foreground">?</kbd>
        </DropdownMenuItem>
        {user?.isAdmin && (
          <DropdownMenuItem onClick={() => navigate('/admin/settings')}>
            <ShieldCheck className="mr-2 h-4 w-4" />
            {t('admin.title')}
          </DropdownMenuItem>
        )}
        {update && (
          <DropdownMenuItem asChild>
            <a href={update.latest.url} target="_blank" rel="noreferrer" className="text-info focus:text-info">
              <ArrowUpCircle className="mr-2 h-4 w-4" />
              {t('update.available', { version: update.latest.version })}
            </a>
          </DropdownMenuItem>
        )}

        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={logout} className="text-destructive focus:text-destructive">
          <LogOut className="mr-2 h-4 w-4" />
          {t('auth.logout')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
    </>
  )
}
