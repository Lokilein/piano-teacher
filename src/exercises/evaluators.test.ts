import { describe, expect, it } from 'vitest'
import { anyOctaveOf, exactKey, sequenceEvaluator, simultaneousEvaluator } from './evaluators'
import type { Evaluator, Verdict } from './types'

/** Plays a script of "+60" (press) and "-60" (release) against an evaluator. */
function play(evaluator: Evaluator, script: string): Verdict[] {
  const held = new Set<number>()
  return script.split(' ').map((step) => {
    const midi = Number(step.slice(1))
    const type = step[0] === '+' ? 'on' : 'off'
    if (type === 'on') held.add(midi)
    else held.delete(midi)
    return evaluator.handle({ type, midi, time: 0, held: new Set(held) })
  })
}

describe('sequenceEvaluator', () => {
  const cMajorFrom = (rule = anyOctaveOf(0)) => sequenceEvaluator([0, 2, 4, 5, 7, 9, 11, 12], rule)

  it('accepts the scale in any octave and ignores note-offs (legato)', () => {
    const verdicts = play(cMajorFrom(), '+48 +50 -48 +52 -50 +53 +55 +57 +59 +60')
    expect(verdicts.at(-1)).toBe('success')
    expect(verdicts.slice(0, -1)).not.toContain('error')
  })

  it('restarts after a wrong note and reports progress', () => {
    const evaluator = cMajorFrom()
    expect(play(evaluator, '+60 +62 +63')).toEqual(['pending', 'pending', 'error'])
    expect(evaluator.progress!()).toEqual({ done: 0, total: 8 })
    play(evaluator, '+60 +62')
    expect(evaluator.progress!()).toEqual({ done: 2, total: 8 })
  })

  it('lets a wrong note that is a valid start begin the new run', () => {
    const evaluator = cMajorFrom()
    expect(play(evaluator, '+60 +62 +72')).toEqual(['pending', 'pending', 'error'])
    expect(evaluator.progress!()).toEqual({ done: 1, total: 8 })
  })

  it('requires the exact start key when asked', () => {
    expect(play(sequenceEvaluator([0, 4], exactKey(64)), '+52 +64 +68')).toEqual(['error', 'pending', 'success'])
  })

  it('supports downward steps', () => {
    expect(play(sequenceEvaluator([0, -4], anyOctaveOf(4)), '+64 +60')).toEqual(['pending', 'success'])
  })
})

describe('simultaneousEvaluator', () => {
  // C major, 1st inversion: E G C → shape 0 3 8 above E.
  const firstInversion = () => simultaneousEvaluator([0, 3, 8], anyOctaveOf(4))

  it('succeeds once exactly the chord is held, in any octave and order', () => {
    expect(play(firstInversion(), '+79 +76 +84')).toEqual(['pending', 'pending', 'success'])
  })

  it('rejects the wrong inversion', () => {
    // C E G is root position, not E G C.
    expect(play(firstInversion(), '+60 +64 +67')).toContain('error')
  })

  it('counts an extra key once, even while it stays held', () => {
    const verdicts = play(firstInversion(), '+64 +67 +62 +72')
    expect(verdicts.filter((v) => v === 'error')).toHaveLength(1)
    expect(verdicts.at(-1)).toBe('pending')
  })

  it('succeeds after the wrong key is released', () => {
    expect(play(firstInversion(), '+64 +65 -65 +67 +72').at(-1)).toBe('success')
  })

  it('requires the exact keys for staff prompts', () => {
    const exact = simultaneousEvaluator([0, 3, 8], exactKey(64))
    expect(play(exact, '+76')).toEqual(['error'])
  })
})
