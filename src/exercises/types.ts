import type { ChordQuality, Clef, Direction, IntervalName, Inversion, Key, Pitch, PitchClass } from '@/theory'
import type { ExerciseFilters } from './filters'

export type Category = 'notes' | 'scales' | 'chords' | 'intervals'
export const CATEGORIES: readonly Category[] = ['notes', 'scales', 'chords', 'intervals']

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
  /** Each inner array sounds together; the outer array is played one after another. */
  | { kind: 'staff'; clef: Clef; key: Key; chords: Pitch[][] }
  | { kind: 'noteName'; pitchClass: PitchClass }
  | { kind: 'scaleName'; key: Key }
  /** Only the key signature plus "Dur"/"Moll" – A major and F♯ minor share it. */
  | { kind: 'keySignature'; clef: Clef; key: Key }
  | { kind: 'chordName'; root: PitchClass; quality: ChordQuality; inversion: Inversion }
  | { kind: 'intervalName'; interval: IntervalName; direction: Direction; start: PitchClass }

/** One key press or release, with the set of keys held after it. */
export interface NoteInput {
  type: 'on' | 'off'
  midi: number
  /** Same time base as performance.now(). */
  time: number
  held: ReadonlySet<number>
}

export type Verdict = 'pending' | 'error' | 'success'

/** Checks the inputs for one presented task; implemented as a small state machine. */
export interface Evaluator {
  handle(input: NoteInput): Verdict
  /** For sequences: how many notes of the current run are already correct. */
  progress?(): { done: number; total: number }
}

/** Shown after skipping: keys to highlight plus the spelled notes. */
export interface Solution {
  midi: number[]
  pitches: PitchClass[]
}

export type Random = () => number

/**
 * "fromDisplay": time from showing the task to the correct input (the default).
 * "fromLastError": a wrong note restarts the run, and only the successful run is timed.
 */
export type Timing = 'fromDisplay' | 'fromLastError'

export interface Exercise<T extends Task = Task> {
  category: Category
  /** Used until the user has changed the filters of this category. */
  defaultFilters: ExerciseFilters
  timing: Timing
  generate(filters: ExerciseFilters): T[]
  present(task: T, random: Random): Prompt
  createEvaluator(task: T, prompt: Prompt): Evaluator
  solution(task: T, prompt: Prompt): Solution
}

export function pickRandom<T>(items: readonly T[], random: Random): T {
  return items[Math.floor(random() * items.length)]
}
