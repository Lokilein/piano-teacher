import { type ChordStyle, type Key, type Pitch, type PitchClass, midiOf, performChord, performSteps } from '@/theory'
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
): Prompt {
  const keys = steps.map((step) => step.map(midiOf))
  const performance = keys.length === 1 && keys[0].length > 1 ? performChord(keys[0], chordStyle) : performSteps(keys)
  return { kind: 'listen', category, steps, performance, hint, key }
}

export function listenHint(enabled: boolean, role: ListenHint['role'], pitchClass: PitchClass): ListenHint | null {
  return enabled ? { role, pitchClass: { letter: pitchClass.letter, accidental: pitchClass.accidental } } : null
}

/** The notes that were actually played – they vary per presentation, unlike the task. */
export function listenedSteps(prompt: Prompt): Pitch[][] {
  if (prompt.kind !== 'listen') throw new Error('Not an ear-training prompt')
  return prompt.steps
}
