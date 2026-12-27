import * as React from 'react'
import { cn } from '@/lib/utils'

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>

/** The fields a phone's Enter key can move to, in a form. */
function nextField(input: HTMLInputElement): HTMLElement | null {
  const form = input.form
  if (!form) return null
  const fields = Array.from(form.elements).filter(
    (element): element is HTMLInputElement | HTMLTextAreaElement =>
      (element instanceof HTMLInputElement && !['hidden', 'checkbox', 'radio', 'button', 'submit', 'file', 'date', 'datetime-local', 'time'].includes(element.type)) ||
      element instanceof HTMLTextAreaElement
  ).filter((element) => !element.disabled && !element.readOnly && element.offsetParent !== null)
  return fields[fields.indexOf(input) + 1] ?? null
}

const touchScreen = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches

/**
 * A text field. On touch screens, inside a form, the keyboard's Enter key
 * says "Next" and goes to the next field, and "Done" on the last one, which
 * submits as before.
 */
const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, onFocus, onKeyDown, ...props }, ref) => {
    return (
      <input
        type={type}
        onFocus={(event) => {
          if (!props.enterKeyHint && event.currentTarget.form) {
            event.currentTarget.enterKeyHint = nextField(event.currentTarget) ? 'next' : 'done'
          }
          onFocus?.(event)
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event)
          if (event.defaultPrevented || event.key !== 'Enter' || !touchScreen()) return
          const next = nextField(event.currentTarget)
          if (next) {
            event.preventDefault()
            next.focus()
          }
        }}
        className={cn(
          'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = 'Input'

export { Input }
