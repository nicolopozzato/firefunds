import { cn, formatMoney } from '@/lib/utils'

interface TransactionAmountProps {
  amount: number
  currencySymbol: string | null
  className?: string
}

/** The headline amount of a detail page: integer part at the page's figure size, decimals and currency symbol a step smaller. */
export default function TransactionAmount({ amount, currencySymbol, className }: TransactionAmountProps) {
  const formatted = formatMoney(amount, currencySymbol)
  const [integerAndDecimals, symbol] = formatted.split(/\s/)
  // The decimals are the last separator and the digits after it, whichever separator the number format uses.
  const match = integerAndDecimals.match(/^(.*)([.,]\d+)$/)
  const integerPart = match ? match[1] : integerAndDecimals
  const decimalPart = match ? match[2] : undefined

  return (
    <span className={cn('font-display font-semibold tracking-tight tabular-nums', className)}>
      <span className="text-[2.5rem] leading-[1.1]">{integerPart}</span>
      {decimalPart !== undefined && <span className="text-[1.75rem]">{decimalPart}</span>}
      {symbol && <span className="text-[1.75rem]">{'\u00a0'}{symbol}</span>}
    </span>
  )
}
