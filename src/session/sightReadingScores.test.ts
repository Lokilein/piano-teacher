import { describe, expect, it } from 'vitest'
import type { PieceRecord } from '@/storage'
import { pieceScore, scoreHistory } from './sightReadingScores'

const record = (score: number, day: string, at: number, extra: Partial<PieceRecord> = {}): PieceRecord => ({
  mode: 'wait',
  level: 1,
  hands: 'right',
  measures: 2,
  keyId: 'C:major',
  timeSignature: '4/4',
  bpm: 80,
  score,
  noteAccuracy: score,
  rhythmAccuracy: null,
  errors: 0,
  missed: 0,
  repeat: false,
  at,
  day,
  ...extra,
})

describe('pieceScore', () => {
  it('is the note accuracy when waiting, notes and rhythm half and half when playing through', () => {
    expect(pieceScore({ noteAccuracy: 80, rhythmAccuracy: null }, 'wait')).toBe(80)
    expect(pieceScore({ noteAccuracy: 90, rhythmAccuracy: 61 }, 'playThrough')).toBe(76)
    expect(pieceScore({ noteAccuracy: 0, rhythmAccuracy: null }, 'playThrough')).toBe(0)
  })
})

describe('scoreHistory', () => {
  const records = [
    record(60, '2026-12-01', 1),
    record(80, '2026-12-01', 2),
    record(100, '2026-12-01', 3, { repeat: true }),
    record(90, '2026-12-03', 4),
    record(10, '2026-12-03', 5, { mode: 'playThrough' }),
  ]

  it('shows the median per practice day of one mode, skipping days without practice', () => {
    const history = scoreHistory(records, { mode: 'wait', includeRepeats: false })
    expect(history.days).toEqual([
      { day: '2026-12-01', median: 70, count: 2 },
      { day: '2026-12-03', median: 90, count: 1 },
    ])
    expect(history.overall).toBe(80)
    expect(history.recent.map((r) => r.score)).toEqual([90, 80, 60])
  })

  it('leaves out repeats unless asked for', () => {
    expect(scoreHistory(records, { mode: 'wait', includeRepeats: true }).count).toBe(4)
    expect(scoreHistory(records, { mode: 'playThrough', includeRepeats: false }).overall).toBe(10)
  })

  it('rounds medians to whole scores', () => {
    const history = scoreHistory([record(70, '2026-12-01', 1), record(81, '2026-12-01', 2)], { mode: 'wait', includeRepeats: false })
    expect(history.days[0].median).toBe(76)
    expect(history.overall).toBe(76)
  })

  it('is empty without pieces', () => {
    expect(scoreHistory([], { mode: 'wait', includeRepeats: false })).toEqual({ days: [], overall: null, recent: [], count: 0 })
  })
})
