import { useState } from 'react'
import { createSearchParams, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Command as CommandPrimitive } from 'cmdk'
import { Banknote, Layers, Search, ShoppingCart, Tag, Tags, Wallet, type LucideIcon } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Command, CommandGroup, CommandItem, CommandList } from '@/components/ui/command'
import { useAppPages } from '@/components/layout/app-pages'
import { useQuickAddActions } from '@/components/layout/quick-add'
import { useDebouncedValue, useSearchSuggestions } from '@/hooks/use-search'
import { matchesWords } from '@/lib/keyboard'
import { cn } from '@/lib/utils'
import type { AccountSuggestion } from '@/types/search'

const accountIcons: Record<AccountSuggestion['type'], LucideIcon> = {
  asset: Wallet,
  expense: ShoppingCart,
  revenue: Banknote,
}

interface PaletteEntry {
  key: string
  label: string
  detail?: string
  icon: LucideIcon
  tone?: string
  href: string
}

/**
 * Ctrl/⌘+K on desktop: one box to go anywhere. Empty, it offers what to add
 * and every page; typing narrows them and adds the accounts, instruments,
 * categories and tags with that name, and a search of the transactions.
 */
export default function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const pages = useAppPages()
  const { transactions: newTransactions, others: newOthers } = useQuickAddActions()
  const [value, setValue] = useState('')

  const query = value.trim()
  const debounced = useDebouncedValue(query, 200)
  const { data: suggestions } = useSearchSuggestions(query.length >= 2 ? debounced : '')
  const fresh = debounced === query && query.length >= 2

  const create: PaletteEntry[] = [...newTransactions, ...newOthers]
    .map((action) => ({ key: `new:${action.href}`, label: action.label, icon: action.icon, tone: action.tone, href: action.href }))
    // "nuova uscita", "add transfer": the words for adding count too.
    .filter((entry) => matchesWords(`${entry.label} ${t('commandPalette.newWords')}`, query))
    // Empty, only the four kinds of transaction: the rest shows when looked for.
    .slice(0, query ? undefined : newTransactions.length)
  const goTo: PaletteEntry[] = pages
    .map((page) => ({ key: `page:${page.href}`, label: page.name, detail: page.section, icon: page.icon, href: page.href }))
    .filter((entry) => matchesWords(`${entry.label} ${entry.detail ?? ''}`, query))
  const found: PaletteEntry[] = fresh
    ? [
        ...(suggestions?.accounts ?? []).map((account) => ({
          key: `account:${account.id}`,
          label: account.name,
          detail: t(`search.accountType_${account.type}`),
          icon: accountIcons[account.type],
          href: `/accounts/${account.type}/${account.id}`,
        })),
        ...(suggestions?.instruments ?? []).map((instrument) => ({
          key: `instrument:${instrument.id}`,
          label: instrument.name,
          detail: instrument.ticker ?? undefined,
          icon: Layers,
          href: `/investments/instruments/${instrument.id}`,
        })),
        ...(suggestions?.categories ?? []).map((category) => ({
          key: `category:${category.id}`,
          label: category.name,
          detail: t('search.categories'),
          icon: Tag,
          href: `/categories/${category.id}`,
        })),
        ...(suggestions?.tags ?? []).map((tag) => ({
          key: `tag:${tag.id}`,
          label: tag.name,
          detail: t('search.tags'),
          icon: Tags,
          href: `/tags/${tag.id}`,
        })),
      ]
    : []

  const close = (next: boolean) => {
    if (!next) setValue('')
    onOpenChange(next)
  }
  const go = (href: string) => {
    close(false)
    navigate(href)
  }

  const group = (heading: string, entries: PaletteEntry[]) =>
    entries.length > 0 && (
      <CommandGroup heading={heading}>
        {entries.map((entry) => (
          <CommandItem key={entry.key} value={entry.key} onSelect={() => go(entry.href)} className="gap-3 py-2">
            <entry.icon className={cn('h-4 w-4 shrink-0', entry.tone ?? 'text-muted-foreground')} />
            <span className="flex-1 truncate">{entry.label}</span>
            {entry.detail && <span className="text-xs text-muted-foreground">{entry.detail}</span>}
          </CommandItem>
        ))}
      </CommandGroup>
    )

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="top-[15%] max-w-xl translate-y-0 gap-0 overflow-hidden p-0 data-[state=closed]:slide-out-to-top-0 data-[state=open]:slide-in-from-top-0 [&>button:last-child]:hidden">
        <DialogTitle className="sr-only">{t('commandPalette.title')}</DialogTitle>
        <DialogDescription className="sr-only">{t('commandPalette.placeholder')}</DialogDescription>
        <Command shouldFilter={false} loop className="bg-transparent">
          <div className="flex items-center gap-3 border-b px-4">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <CommandPrimitive.Input
              autoFocus
              value={value}
              onValueChange={setValue}
              placeholder={t('commandPalette.placeholder')}
              className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            <kbd className="rounded border bg-muted px-1.5 font-mono text-[10px] text-muted-foreground">Esc</kbd>
          </div>
          <CommandList className="max-h-[min(60vh,28rem)] p-1">
            {query && (
              <CommandGroup>
                <CommandItem
                  value="search"
                  onSelect={() => go(`/search?${createSearchParams({ q: query }).toString()}`)}
                  className="gap-3 py-2"
                >
                  <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="flex-1 truncate">{t('search.searchTransactions', { query })}</span>
                </CommandItem>
              </CommandGroup>
            )}
            {group(t('commandPalette.found'), found)}
            {group(t('commandPalette.create'), create)}
            {group(t('commandPalette.goTo'), goTo)}
          </CommandList>
          <div className="flex items-center gap-4 border-t px-4 py-2 text-xs text-muted-foreground">
            <span><kbd className="font-mono">↑↓</kbd> {t('commandPalette.move')}</span>
            <span><kbd className="font-mono">↵</kbd> {t('commandPalette.open')}</span>
            <span className="ml-auto"><kbd className="font-mono">?</kbd> {t('keyboardShortcuts.title')}</span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
