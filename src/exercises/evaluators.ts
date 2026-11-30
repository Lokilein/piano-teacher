import type { Evaluator } from './types'

/** Decides which key may serve as the reference note (exact key or any octave). */
export type ReferenceRule = (midi: number) => boolean

export const exactKey =
  (midi: number): ReferenceRule =>
  (candidate) =>
    candidate === midi

export const anyOctaveOf =
  (chroma: number): ReferenceRule =>
  (candidate) =>
    ((candidate % 12) + 12) % 12 === chroma

/**
 * Notes played one after another (scale, melodic interval). `offsets` are the
 * semitone distances from the first note. Only note-on counts, so overlapping
 * legato does not matter. A wrong note restarts the run; if that note is itself a
 * valid first note, it starts the new run right away.
 */
export function sequenceEvaluator(offsets: readonly number[], isStart: ReferenceRule): Evaluator {
  let base: number | null = null
  let done = 0

  function begin(midi: number): boolean {
    if (!isStart(midi)) return false
    base = midi
    done = 1
    return true
  }

  return {
    handle(input) {
      if (input.type !== 'on') return 'pending'
      if (base === null) return begin(input.midi) ? (done === offsets.length ? 'success' : 'pending') : 'error'
      if (input.midi === base + offsets[done]) {
        done++
        return done === offsets.length ? 'success' : 'pending'
      }
      base = null
      done = 0
      begin(input.midi)
      return 'error'
    },
    progress: () => ({ done, total: offsets.length }),
  }
}

/**
 * Notes held together (chord, harmonic interval). `shape` are the semitone
 * distances from the lowest note. Success as soon as exactly these keys are held;
 * every pressed key that cannot belong to the shape is an error.
 */
export function simultaneousEvaluator(shape: readonly number[], isLowest: ReferenceRule): Evaluator {
  function fits(held: ReadonlySet<number>): { complete: boolean } | null {
    const keys = [...held]
    if (keys.length === 0) return { complete: false }
    if (keys.length > shape.length) return null
    for (const key of keys) {
      for (const offset of shape) {
        const lowest = key - offset
        if (!isLowest(lowest)) continue
        const allowed = new Set(shape.map((o) => lowest + o))
        if (keys.every((k) => allowed.has(k))) return { complete: keys.length === shape.length }
      }
    }
    return null
  }

  return {
    handle(input) {
      if (input.type !== 'on') return 'pending'
      const result = fits(input.held)
      if (result) return result.complete ? 'success' : 'pending'
      // A wrong key that is still held was already counted; only the key that broke the chord is an error.
      const before = new Set(input.held)
      before.delete(input.midi)
      return fits(before) ? 'error' : 'pending'
    },
  }
}
