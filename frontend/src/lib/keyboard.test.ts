import { describe, expect, it } from 'vitest'
import { matchesWords } from './keyboard'

describe('matchesWords', () => {
  it('finds every word, ignoring case and accents', () => {
    expect(matchesWords('Caffè al bar', 'caffe')).toBe(true)
    expect(matchesWords('Report patrimonio', 'patr rep')).toBe(true)
    expect(matchesWords('Report patrimonio', 'flusso')).toBe(false)
    expect(matchesWords('Qualsiasi', '')).toBe(true)
  })
})
