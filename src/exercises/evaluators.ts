import type { Evaluator, NoteInput, Verdict } from './types'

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
    progress: () => ({
      done,
      total: offsets.length,
      keys: base === null ? [] : offsets.slice(0, done).map((offset) => base! + offset),
    }),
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

/**
 * A chord (or harmonic interval) may be played in two ways, so it also works with a
 * mouse on the on-screen keyboard and as a broken chord on the piano:
 * - held together: all keys down at the same time, in any order of pressing;
 * - broken: one after another from the lowest note upwards, releasing is allowed.
 * There is no time window – what counts is the keys, not how fast they come.
 *
 * A pressed key that fits neither way is an error. A key that only fits the
 * "together" way is fine while it is held, but releasing it before the chord is
 * complete is an error (e.g. a mouse click on E first when C–E–G is asked).
 * Every error starts the broken run over. Holding a wrong chord is not excused by
 * a matching broken run, because the broken way only counts while no other key is held.
 */
export function chordEvaluator(shape: readonly number[], isLowest: ReferenceRule): Evaluator {
  const together = simultaneousEvaluator(shape, isLowest)
  let broken = sequenceEvaluator(shape, isLowest)
  /** Keys whose press was already counted as an error – their release is not counted again. */
  const counted = new Set<number>()

  const runKeys = () => broken.progress!().keys
  const restartRun = () => (broken = sequenceEvaluator(shape, isLowest))

  function release(midi: number): Verdict {
    const wasCounted = counted.delete(midi)
    if (wasCounted || runKeys().includes(midi)) return 'pending'
    restartRun()
    return 'error'
  }

  function press(input: NoteInput): Verdict {
    const togetherVerdict = together.handle(input)
    let brokenVerdict = broken.handle(input)
    if (brokenVerdict !== 'error' && [...input.held].some((key) => !runKeys().includes(key))) brokenVerdict = 'error'
    if (togetherVerdict === 'success' || brokenVerdict === 'success') return 'success'
    if (togetherVerdict === 'pending' || brokenVerdict === 'pending') return 'pending'
    if (!runKeys().includes(input.midi)) restartRun()
    // The whole wrong grip is one mistake: none of its keys counts again on release.
    for (const key of input.held) if (!runKeys().includes(key)) counted.add(key)
    return 'error'
  }

  return {
    handle: (input) => (input.type === 'on' ? press(input) : release(input.midi)),
    progress: () => broken.progress!(),
  }
}
