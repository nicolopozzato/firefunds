import { describe, expect, it } from 'vitest'
import { formatNumberInput, parseNumberInput } from './number-input'

describe('parseNumberInput', () => {
  it('reads a comma or a dot as the decimal separator', () => {
    expect(parseNumberInput('12,50', 'it-IT')).toBe('12.50')
    expect(parseNumberInput('12.50', 'it-IT')).toBe('12.50')
    expect(parseNumberInput('12.5', 'en-US')).toBe('12.5')
    expect(parseNumberInput('12,5', 'en-US')).toBe('12.5')
  })

  it('reads the grouping separator of the format before three digits', () => {
    expect(parseNumberInput('1.234', 'it-IT')).toBe('1234')
    expect(parseNumberInput('1,234', 'en-US')).toBe('1234')
    expect(parseNumberInput('1.234,56', 'it-IT')).toBe('1234.56')
    expect(parseNumberInput('1,234.56', 'en-US')).toBe('1234.56')
    expect(parseNumberInput('1.234.567', 'it-IT')).toBe('1234567')
    expect(parseNumberInput("1'234.56", 'de-CH')).toBe('1234.56')
    expect(parseNumberInput('1 234,56', 'fr-FR')).toBe('1234.56')
  })

  it('keeps what is being typed', () => {
    expect(parseNumberInput('', 'it-IT')).toBe('')
    expect(parseNumberInput('12,', 'it-IT')).toBe('12')
    expect(parseNumberInput(',5', 'it-IT')).toBe('0.5')
    expect(parseNumberInput('-', 'it-IT')).toBe('-')
    expect(parseNumberInput('-12,3', 'it-IT')).toBe('-12.3')
    expect(parseNumberInput('007', 'it-IT')).toBe('7')
  })
})

describe('formatNumberInput', () => {
  it('writes the number in the format, with its decimals', () => {
    expect(formatNumberInput('1234.5', 'it-IT')).toBe('1.234,5')
    expect(formatNumberInput('1234.50', 'en-US')).toBe('1,234.50')
    expect(formatNumberInput('-12', 'it-IT')).toBe('-12')
    expect(formatNumberInput('', 'it-IT')).toBe('')
  })
})
