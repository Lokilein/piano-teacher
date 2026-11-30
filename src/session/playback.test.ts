import { describe, expect, it } from 'vitest'
import { C_MAJOR, STEP_MS, parsePitch } from '@/theory'
import type { Solution } from '@/exercises'
import { solutionPerformance } from './playback'

const solution = (chords: string[][]): Solution => ({
  label: { kind: 'scale', key: C_MAJOR },
  chords: chords.map((c) => c.map(parsePitch)),
  key: C_MAJOR,
})

describe('solutionPerformance', () => {
  it('plays a melody note after note', () => {
    expect(solutionPerformance(solution([['C4'], ['E4']])).map((n) => [n.midi, n.startMs])).toEqual([
      [60, 0],
      [64, STEP_MS],
    ])
  })

  it('plays a chord together and then broken', () => {
    const notes = solutionPerformance(solution([['C4', 'E4', 'G4']]))
    expect(notes).toHaveLength(6)
    expect(notes.slice(0, 3).every((n) => n.startMs === 0)).toBe(true)
  })
})
