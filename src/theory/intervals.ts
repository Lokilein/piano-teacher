import { type Accidental, type Pitch, diatonicIndex, midiOf, pitchFromDiatonicIndex } from './pitch'

/**
 * Intervals are spelled: a major third always spans three letters (E → G♯, never
 * E → A♭), so the second note is written correctly for the key.
 */
export const INTERVAL_NAMES = ['m2', 'M2', 'm3', 'M3', 'P4', 'TT', 'P5', 'm6', 'M6', 'm7', 'M7', 'P8'] as const
export type IntervalName = (typeof INTERVAL_NAMES)[number]

export type Direction = 'up' | 'down'

interface IntervalDefinition {
  /** Letter steps: 1 for a second, 2 for a third, … */
  steps: number
  semitones: number
}

const INTERVALS: Record<IntervalName, IntervalDefinition> = {
  m2: { steps: 1, semitones: 1 },
  M2: { steps: 1, semitones: 2 },
  m3: { steps: 2, semitones: 3 },
  M3: { steps: 2, semitones: 4 },
  P4: { steps: 3, semitones: 5 },
  // The tritone is written as an augmented fourth (C → F♯).
  TT: { steps: 3, semitones: 6 },
  P5: { steps: 4, semitones: 7 },
  m6: { steps: 5, semitones: 8 },
  M6: { steps: 5, semitones: 9 },
  m7: { steps: 6, semitones: 10 },
  M7: { steps: 6, semitones: 11 },
  P8: { steps: 7, semitones: 12 },
}

export function intervalSemitones(name: IntervalName): number {
  return INTERVALS[name].semitones
}

/**
 * The note an interval above (or below) the given one, or null if it would need
 * more than a double sharp or flat.
 */
export function transpose(pitch: Pitch, name: IntervalName, direction: Direction = 'up'): Pitch | null {
  const sign = direction === 'up' ? 1 : -1
  const { steps, semitones } = INTERVALS[name]
  const natural = pitchFromDiatonicIndex(diatonicIndex(pitch) + sign * steps)
  const accidental = midiOf(pitch) + sign * semitones - midiOf(natural)
  if (accidental < -2 || accidental > 2) return null
  return { ...natural, accidental: accidental as Accidental }
}
