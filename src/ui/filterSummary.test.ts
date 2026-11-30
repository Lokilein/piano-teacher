import { describe, expect, it } from 'vitest'
import { BASE_FILTERS } from '@/exercises'
import { intervalsSummary, inversionsSummary, keysSummary, modesSummary, rangeSummary } from './filterSummary'

describe('filter summaries', () => {
  it('describes keys and range', () => {
    expect(keysSummary(BASE_FILTERS, 'german')).toBe('Bis 2 Vorzeichen')
    expect(keysSummary({ ...BASE_FILTERS, keys: { kind: 'single', keyId: 'F#:minor' } }, 'german')).toBe('fis-Moll')
    expect(rangeSummary(BASE_FILTERS, 'german')).toBe('Bis 2 Hilfslinien')
    expect(rangeSummary({ ...BASE_FILTERS, range: { kind: 'keys', low: 48, high: 71 } }, 'german')).toBe('C3 bis H4')
  })

  it('describes multi selections', () => {
    expect(modesSummary(['major', 'minor'])).toBe('Dur und Moll')
    expect(modesSummary(['minor'])).toBe('Nur Moll')
    expect(inversionsSummary([0, 1, 2])).toBe('Alle')
    expect(inversionsSummary([2, 0])).toBe('Grundstellung, 2. Umkehrung')
    expect(intervalsSummary(BASE_FILTERS.intervals)).toBe('Alle')
    expect(intervalsSummary(['P5', 'M3'])).toBe('große Terz, reine Quinte')
    expect(intervalsSummary(['m2', 'M2', 'm3'])).toBe('3 ausgewählt')
  })
})
