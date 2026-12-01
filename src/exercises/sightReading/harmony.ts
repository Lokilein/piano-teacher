import { type Degree, type Key, type PitchClass, harmonicScalePitchClasses, scalePitchClasses } from '@/theory'
import type { Random } from '../types'
import { type Weighted, pickWeighted } from './random'

/**
 * The harmonic frame: one chord per measure, following the functions of tonal
 * harmony – tonic → subdominant → dominant → tonic. The piece always starts and
 * ends on the tonic; with three or more measures the end is a cadence (V–I or IV–I).
 */
export function generateProgression(key: Key, measures: number, random: Random): Degree[] {
  const pick = (options: Weighted<Degree>[]) => pickWeighted(options, random)!
  if (measures <= 1) return [1]
  // Two measures: a short cadence on its own reads well, but a plain I–I is allowed too.
  if (measures === 2) return [pick([{ value: 5, weight: 5 }, { value: 4, weight: 3 }, { value: 1, weight: 2 }]), 1]

  const beforeEnd = pick([{ value: 5, weight: 3 }, { value: 4, weight: 1 }])
  const middle: Degree[] = []
  for (let i = 0; i < measures - 3; i++) middle.push(pick(leadingTo(beforeEnd, key)))
  return [1, ...middle, beforeEnd, 1]
}

/** Chords that lead well into the cadence chord. Minor leaves out the diminished II. */
function leadingTo(target: Degree, key: Key): Weighted<Degree>[] {
  if (target === 4) return [{ value: 6, weight: 1 }]
  return key.mode === 'major'
    ? [{ value: 4, weight: 3 }, { value: 2, weight: 2 }, { value: 6, weight: 2 }]
    : [{ value: 4, weight: 3 }, { value: 6, weight: 2 }]
}

/** The scale melodies use over a chord: in minor the dominant brings the leading tone. */
export function scaleFor(key: Key, degree: Degree): PitchClass[] {
  return key.mode === 'minor' && degree === 5 ? harmonicScalePitchClasses(key) : scalePitchClasses(key)
}

/** Root, third and fifth of the triad on a degree, stacked from the scale. */
export function triadPitchClasses(key: Key, degree: Degree): PitchClass[] {
  const scale = scaleFor(key, degree)
  return [0, 2, 4].map((offset) => scale[(degree - 1 + offset) % 7])
}
