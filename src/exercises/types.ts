import {
  type ChordQuality,
  type DegreeChordKind,
  type Clef,
  type Degree,
  type Direction,
  type IntervalName,
  type Inversion,
  type Key,
  type Pitch,
  type PitchClass,
  type TimedNote,
  midiOf,
} from '@/theory'
import type { ExerciseFilters } from './filters'
import type { AnswerOptions, Question } from './naming'

export type Category = 'notes' | 'scales' | 'chords' | 'intervals'
export const CATEGORIES: readonly Category[] = ['notes', 'scales', 'chords', 'intervals']

/**
 * A task is what gets measured: its ID identifies it in the statistics.
 * How it is shown this time (e.g. which key signature) is the Prompt.
 */
export interface Task {
  id: string
  category: Category
  /** Set when the task is named instead of played: the answer buttons to offer. */
  naming?: AnswerOptions
  /** Set when the notes of the named task are tapped instead of played. */
  spelling?: boolean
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
  /** "Stufe II in C-Dur" – the chord has to be worked out from the key. */
  | { kind: 'chordDegree'; key: Key; degree: Degree; chordKind: DegreeChordKind; inversion: Inversion }
  | { kind: 'intervalName'; interval: IntervalName; direction: Direction; start: PitchClass }
  /** Ear training: the task is only heard. `steps` are the notes as written on the result page. */
  | { kind: 'listen'; category: Category; steps: Pitch[][]; performance: TimedNote[]; hint: ListenHint | null; key: Key }

/** The note to start from, so only the rest has to be found by ear. */
export interface ListenHint {
  /** "reference": the tonic played before the task. */
  role: 'start' | 'lowest' | 'reference'
  pitchClass: PitchClass
}

/** Ear-training tasks are only right or wrong; they keep their own IDs and statistics. */
export const EAR_PREFIX = 'ear:'

export function isEarTaskId(taskId: string): boolean {
  return taskId.startsWith(EAR_PREFIX)
}

/** One key press or release, with the set of keys held after it. */
export interface NoteInput {
  type: 'on' | 'off'
  midi: number
  /** Same time base as performance.now(). */
  time: number
  held: ReadonlySet<number>
  velocity?: number
  source?: 'piano' | 'screen'
}

export type Verdict = 'pending' | 'error' | 'success'

/** Checks the inputs for one presented task; implemented as a small state machine. */
export interface Evaluator {
  handle(input: NoteInput): Verdict
  /** For sequences: the correct keys of the current run so far. */
  progress?(): Progress
}

export interface Progress {
  done: number
  total: number
  /** Keys already played correctly in this run, for highlighting on the keyboard. */
  keys: number[]
}

/** The chord is this degree in this key – e.g. C major is I in C major and IV in G major. */
export interface ChordFunction {
  key: Key
  degree: Degree
}

/** What the task was, for the result page ("1. Umkehrung C-Dur-Akkord"). */
export type SolutionLabel =
  | { kind: 'note'; pitch: Pitch; anyOctave: boolean }
  | { kind: 'scale'; key: Key }
  | { kind: 'chord'; root: PitchClass; quality: ChordQuality; inversion: Inversion; functions: ChordFunction[] }
  | { kind: 'interval'; interval: IntervalName; direction: Direction }

/** The result page: what it was, and the notes as they are written. */
export interface Solution {
  label: SolutionLabel
  /** Arranged like on the staff: each inner array sounds together. */
  chords: Pitch[][]
  /** Set when the task was shown on a staff; otherwise the UI picks a fitting clef. */
  clef?: Clef
  key: Key
}

export function solutionKeys(solution: Solution): number[] {
  return solution.chords.flat().map(midiOf)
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
  /** Naming without the piano: what is asked and expected for this presentation. */
  question(task: T, prompt: Prompt): Question
  /** Tapping the notes of a named task; absent where there is nothing to spell. */
  spellQuestion?(task: T, prompt: Prompt): Question
  /** Naming: the buttons to offer for a whole set of tasks. */
  answerOptions?(tasks: readonly T[], filters: ExerciseFilters): AnswerOptions
}

export function pickRandom<T>(items: readonly T[], random: Random): T {
  return items[Math.floor(random() * items.length)]
}
