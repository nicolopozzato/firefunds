import { numberFormatter } from '@/lib/utils'
import type { NumberFormat } from '@/types/auth'

/** The decimal and grouping characters of a number format ("," and "." for Italian). */
function separators(format?: NumberFormat): { decimal: string; group: string } {
  const parts = numberFormatter({}, format).formatToParts(12345.6)
  return {
    decimal: parts.find((part) => part.type === 'decimal')?.value ?? '.',
    group: parts.find((part) => part.type === 'group')?.value ?? ',',
  }
}

/**
 * What the user typed, as the plain number the forms keep ("-1234.56"; ""
 * for nothing). Both "12,50" and "12.50" are 12.5 whatever the format: a
 * single separator is a decimal one, unless it is the format's grouping one
 * followed by exactly three digits ("1.234" in Italian is a thousand). With
 * both, the last one is the decimal separator ("1.234,56", "1,234.56").
 */
export function parseNumberInput(text: string, format?: NumberFormat): string {
  const { group } = separators(format)
  const negative = /^\s*[-−]/.test(text)
  // Spaces, apostrophes and the like group digits in some formats (fr-FR, de-CH): never a separator.
  const cleaned = text.replace(/[^\d.,]/g, '')
  if (cleaned === '') return negative ? '-' : ''

  const lastDot = cleaned.lastIndexOf('.')
  const lastComma = cleaned.lastIndexOf(',')
  let integer = cleaned
  let fraction = ''

  if (lastDot >= 0 && lastComma >= 0) {
    const at = Math.max(lastDot, lastComma)
    integer = cleaned.slice(0, at)
    fraction = cleaned.slice(at + 1)
  } else if (lastDot >= 0 || lastComma >= 0) {
    const separator = lastDot >= 0 ? '.' : ','
    const pieces = cleaned.split(separator)
    const grouping =
      pieces.length > 2 || (separator === group && pieces.length === 2 && pieces[1].length === 3 && pieces[0].length > 0 && pieces[0].length <= 3)
    if (grouping) {
      integer = pieces.join('')
    } else {
      integer = pieces[0]
      fraction = pieces.slice(1).join('')
    }
  }

  integer = integer.replace(/[.,]/g, '').replace(/^0+(?=\d)/, '')
  const number = fraction !== '' || /[.,]$/.test(cleaned) ? `${integer || '0'}.${fraction}` : integer
  return `${negative ? '-' : ''}${number}`.replace(/\.$/, '')
}

/** A plain number ("1234.5") as the user reads numbers ("1.234,5"), keeping the decimals it has. */
export function formatNumberInput(value: string, format?: NumberFormat): string {
  if (value === '' || value === '-' || Number.isNaN(Number(value))) return value
  const decimals = value.includes('.') ? value.split('.')[1].length : 0
  return numberFormatter({ minimumFractionDigits: decimals, maximumFractionDigits: Math.max(decimals, 0) }, format).format(Number(value))
}
