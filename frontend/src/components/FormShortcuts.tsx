import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import ConfirmDialog from '@/components/ConfirmDialog'
import { useIsMobile } from '@/hooks/use-media-query'

/** A menu, picker, suggestion list or dialog is open: Esc and Enter belong to it. */
function layerOpen(): boolean {
  return document.querySelector(
    '[role="dialog"][data-state="open"], [data-radix-popper-content-wrapper], [role="listbox"]:not([hidden])'
  ) !== null
}

interface FormShortcutsProps {
  /** Leaving the form without saving (the Cancel button's action). */
  onCancel: () => void
  /** The id of the field the cursor starts in. */
  focusId?: string
}

/**
 * The keyboard of a form on larger screens, placed inside the <form>: the
 * cursor starts in its first field, Ctrl/⌘+Enter presses the button marked
 * `data-form-key="save"`, with Shift the one marked "save-new", Esc cancels,
 * asking first once something was written or picked. Nothing on phones.
 */
export default function FormShortcuts({ onCancel, focusId }: FormShortcutsProps) {
  const { t } = useTranslation()
  const isMobile = useIsMobile()
  const anchorRef = useRef<HTMLSpanElement>(null)
  const touched = useRef(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  // The page passes a fresh function every render: the key handler reads the latest.
  const cancelRef = useRef(onCancel)
  useEffect(() => {
    cancelRef.current = onCancel
  })

  useEffect(() => {
    if (isMobile) return
    if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true })
  }, [isMobile, focusId])

  useEffect(() => {
    const form = anchorRef.current?.closest('form')
    if (isMobile || !form) return

    // Anything written or picked counts, so Esc asks before throwing it away.
    const markTouched = () => (touched.current = true)
    const onClick = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest('[role="option"], [role="radio"], [role="tab"]')) markTouched()
    }
    // A choice made from the keyboard (Enter in a picker or the suggestions) fires no click.
    const QUIET_KEYS = new Set(['Tab', 'Escape', 'Shift', 'Control', 'Alt', 'Meta', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])
    const onKey = (event: KeyboardEvent) => {
      if (QUIET_KEYS.has(event.key) || event.metaKey || event.ctrlKey) return
      if (event.target instanceof Element && (form.contains(event.target) || event.target.closest('[data-radix-popper-content-wrapper]'))) markTouched()
    }
    form.addEventListener('input', markTouched)
    document.addEventListener('click', onClick, true)
    document.addEventListener('keydown', onKey, true)

    const onKeyDown = (event: KeyboardEvent) => {
      if (layerOpen()) return
      if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
        const button = form.querySelector<HTMLButtonElement>(`[data-form-key="${event.shiftKey ? 'save-new' : 'save'}"]`)
        if (!button || button.disabled) return
        event.preventDefault()
        button.click()
      } else if (event.key === 'Escape' && !event.repeat) {
        event.preventDefault()
        if (touched.current) setConfirmCancel(true)
        else cancelRef.current()
      }
    }
    // Capture, on the window: before the pickers' own handlers close themselves on the same key.
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      form.removeEventListener('input', markTouched)
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('keydown', onKey, true)
      window.removeEventListener('keydown', onKeyDown, true)
    }
  }, [isMobile])

  return (
    <>
      <span ref={anchorRef} hidden />
      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title={t('formShortcuts.discardTitle')}
        description={t('formShortcuts.discardDescription')}
        confirmLabel={t('formShortcuts.discard')}
        onConfirm={() => {
          setConfirmCancel(false)
          onCancel()
        }}
      />
    </>
  )
}
