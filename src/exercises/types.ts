import type { Clef, Key, Pitch, PitchClass } from '@/theory'
import type { ExerciseFilters } from './filters'

export type Category = 'notes' | 'scales' | 'chords' | 'intervals'

/**
 * A task is what gets measured: its ID identifies it in the statistics.
 * How it is shown this time (e.g. which key signature) is the Prompt.
 */
export interface Task {
  id: string
  category: Category
}

/** What the user sees. The UI renders it, applying the chosen naming system. */
export type Prompt =
  | { kind: 'staff'; clef: Clef; key: Key; pitches: Pitch[] }
  | { kind: 'noteName'; pitchClass: PitchClass }

/** One key press or release, with the set of keys held after it. */
export interface NoteInput {
  type: 'on' | 'off'
  midi: number
  /** Same time base as performance.now(). */
  time: number
  held: ReadonlySet<number>
}

export type Verdict = 'pending' | 'error' | 'success'

/** Checks the inputs for one presented task; implemented as a small state machine per category. */
export interface Evaluator {
  handle(input: NoteInput): Verdict
}

/** Shown after skipping: keys to highlight plus the spelled notes. */
export interface Solution {
  midi: number[]
  pitches: PitchClass[]
}

export type Random = () => number

export interface Exercise<T extends Task = Task> {
  category: Category
  /** Used until the user has changed the filters of this category. */
  defaultFilters: ExerciseFilters
  generate(filters: ExerciseFilters): T[]
  present(task: T, random: Random): Prompt
  createEvaluator(task: T, prompt: Prompt): Evaluator
  solution(task: T, prompt: Prompt): Solution
}

export function pickRandom<T>(items: readonly T[], random: Random): T {
  return items[Math.floor(random() * items.length)]
}
