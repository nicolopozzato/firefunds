import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import CommandPalette from '@/components/layout/CommandPalette'
import { GO_KEYS, MOD_KEY, isTyping } from '@/lib/keyboard'

/** How long after "g" the second key still counts. */
const SEQUENCE_MS = 1500


/**
 * Desktop keyboard: Ctrl/⌘+K opens the command palette, "?" the list of
 * shortcuts, "n" a new transaction, "g" then a letter a section ("/" puts
 * the cursor in the search box, see SearchBox). Single keys are ignored
 * while writing in a field or with a dialog open.
 */
export default function KeyboardShortcuts() {
  const navigate = useNavigate()
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const pendingGo = useRef(0)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey) && !event.altKey) {
        event.preventDefault()
        setHelpOpen(false)
        setPaletteOpen((open) => !open)
        return
      }
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return
      if (document.querySelector('[role="dialog"][data-state="open"], [role="menu"][data-state="open"]')) return

      const key = event.key.toLowerCase()
      if (Date.now() - pendingGo.current < SEQUENCE_MS) {
        pendingGo.current = 0
        const href = GO_KEYS[key]
        if (href) {
          event.preventDefault()
          navigate(href)
        }
        return
      }
      if (event.key === '?') {
        event.preventDefault()
        setHelpOpen(true)
      } else if (key === 'g') {
        pendingGo.current = Date.now()
      } else if (key === 'n') {
        event.preventDefault()
        navigate('/transactions/new')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [navigate])

  return (
    <>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
      <ShortcutsDialog open={helpOpen} onOpenChange={setHelpOpen} />
    </>
  )
}

function Keys({ keys }: { keys: string[] }) {
  return (
    <span className="flex shrink-0 items-center gap-1">
      {keys.map((key, index) => (
        <kbd key={index} className="min-w-6 rounded border bg-muted px-1.5 py-0.5 text-center font-mono text-xs text-muted-foreground">
          {key}
        </kbd>
      ))}
    </span>
  )
}

/** The list the "?" key opens, also from the user menu. */
export function ShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation()
  const general: [string, string[]][] = [
    [t('keyboardShortcuts.palette'), [MOD_KEY, 'K']],
    [t('keyboardShortcuts.search'), ['/']],
    [t('keyboardShortcuts.newTransaction'), ['N']],
    [t('keyboardShortcuts.help'), ['?']],
  ]
  const goTo: [string, string[]][] = [
    [t('navigation.dashboard'), ['G', 'H']],
    [t('navigation.transactions'), ['G', 'T']],
    [t('navigation.wealth'), ['G', 'P']],
    [t('navigation.investments'), ['G', 'I']],
    [t('navigation.reports'), ['G', 'R']],
    [t('navigation.categories'), ['G', 'C']],
    [t('preferences.title'), ['G', 'S']],
  ]
  const section = (title: string, rows: [string, string[]][]) => (
    <section className="space-y-1">
      <h3 className="group-label">{title}</h3>
      {rows.map(([label, keys]) => (
        <div key={label} className="flex items-center justify-between gap-4 py-1 text-sm">
          <span>{label}</span>
          <Keys keys={keys} />
        </div>
      ))}
    </section>
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t('keyboardShortcuts.title')}</DialogTitle>
          <DialogDescription>{t('keyboardShortcuts.description')}</DialogDescription>
        </DialogHeader>
        {section(t('keyboardShortcuts.general'), general)}
        {section(t('keyboardShortcuts.goTo'), goTo)}
      </DialogContent>
    </Dialog>
  )
}
