import { type ChordStyle, type Key, type Pitch, type PitchClass, type TimedNote, delayed, midiOf, performChord, performSteps, performanceLength } from '@/theory'
import type { Category, ListenHint, Prompt } from './types'

/**
 * Builds the prompt of an ear-training task. A single group of several notes is
 * a chord (or harmonic interval) and is played in the chosen style; everything
 * else is played note after note.
 */
export function listenPrompt(
  category: Category,
  steps: Pitch[][],
  key: Key,
  hint: ListenHint | null,
  chordStyle: ChordStyle = 'together',
  reference: number | null = null,
): Prompt {
  const keys = steps.map((step) => step.map(midiOf))
  const task = keys.length === 1 && keys[0].length > 1 ? performChord(keys[0], chordStyle) : performSteps(keys)
  return { kind: 'listen', category, steps, performance: withReference(task, reference), hint, key }
}

/** Silence after the reference tone, so it is not heard as part of the task. */
const REFERENCE_PAUSE_MS = 500

function withReference(task: TimedNote[], reference: number | null): TimedNote[] {
  if (reference === null) return task
  const lead = performSteps([[reference]])
  return [...lead, ...delayed(task, performanceLength(lead) + REFERENCE_PAUSE_MS)]
}

/** The tonic at or below the key, within an octave – close enough to relate the two. */
export function referenceKeyBelow(midi: number, tonic: PitchClass): number {
  const tonicChroma = ((midiOf({ ...tonic, octave: 4 }) % 12) + 12) % 12
  return midi - ((((midi - tonicChroma) % 12) + 12) % 12)
}

export function listenHint(enabled: boolean, role: ListenHint['role'], pitchClass: PitchClass): ListenHint | null {
  return enabled ? { role, pitchClass: { letter: pitchClass.letter, accidental: pitchClass.accidental } } : null
}

/** The notes that were actually played – they vary per presentation, unlike the task. */
export function listenedSteps(prompt: Prompt): Pitch[][] {
  if (prompt.kind !== 'listen') throw new Error('Not an ear-training prompt')
  return prompt.steps
}
