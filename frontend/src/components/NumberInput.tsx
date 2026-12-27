import { forwardRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Input, type InputProps } from '@/components/ui/input'
import { formatNumberInput, parseNumberInput } from '@/lib/number-input'
import { cn } from '@/lib/utils'

interface NumberInputProps extends Omit<InputProps, 'type' | 'value' | 'onChange' | 'inputMode' | 'step' | 'min' | 'max'> {
  /** The plain number ("1234.56"), or "" when empty. */
  value: string
  onValueChange: (value: string) => void
  /** A ± button inside the field: phone keyboards for decimals have no minus. */
  allowNegative?: boolean
}

/**
 * An amount, price or rate typed as the user writes numbers: "12,50" and
 * "12.50" are both 12.5, "1.234,56" is read in the user's format, and when
 * the field is left it shows the number formatted (1.234,56). The decimal
 * keyboard on phones. Replaces <input type="number">, which follows the
 * browser's language and changes its value when scrolled over.
 */
const NumberInput = forwardRef<HTMLInputElement, NumberInputProps>(
  ({ value, onValueChange, allowNegative = false, className, onFocus, onBlur, ...props }, ref) => {
    const { t } = useTranslation()
    const [text, setText] = useState<string | null>(null)
    // While typing, what is typed; otherwise the value formatted. A value set from outside wins.
    const editing = text !== null && parseNumberInput(text) === value
    const shown = editing ? text : formatNumberInput(value)

    const change = (next: string) => {
      const parsed = parseNumberInput(next)
      setText(next)
      onValueChange(allowNegative ? parsed : parsed.replace('-', ''))
    }
    const flip = () => {
      const next = value.startsWith('-') ? value.slice(1) : value === '' ? '-' : `-${value}`
      setText(null)
      onValueChange(next)
    }

    return (
      <div className="relative">
        <Input
          ref={ref}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          className={cn('tabular-nums', allowNegative && 'pr-11', className)}
          value={shown}
          onChange={(event) => change(event.target.value)}
          onFocus={(event) => {
            setText(formatNumberInput(value))
            onFocus?.(event)
          }}
          onBlur={(event) => {
            setText(null)
            if (value === '-') onValueChange('')
            onBlur?.(event)
          }}
          {...props}
        />
        {allowNegative && (
          <button
            type="button"
            aria-label={t('common.changeSign')}
            title={t('common.changeSign')}
            className="absolute right-1 top-1/2 flex h-8 w-9 -translate-y-1/2 items-center justify-center rounded-md text-sm font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            onClick={flip}
            disabled={props.disabled}
          >
            ±
          </button>
        )}
      </div>
    )
  }
)
NumberInput.displayName = 'NumberInput'

export default NumberInput
