import {
  type ChordQuality,
  type Degree,
  type IntervalName,
  type Inversion,
  type Key,
  type Mode,
  type PitchClass,
  chroma,
  samePitchClass,
} from '@/theory'
import type { AnswerMode, ExerciseFilters, PromptFilter } from './filters'
import { type Exercise, type Task, EAR_PREFIX } from './types'

/**
 * Practising without the piano, in two directions: naming what is shown or heard
 * ("name"), and tapping the notes of what is named ("spell": D major, 2nd
 * inversion → A D F♯). Both are different skills from playing, so their tasks
 * get IDs of their own ("name:…", "spell:…"; by ear "ear:name:…" and the
 * dictation "ear:spell:…").
 */
export const NAME_PREFIX = 'name:'
export const SPELL_PREFIX = 'spell:'

/** How a stored task was answered, read from its ID. */
export function answerModeOfTaskId(id: string): AnswerMode {
  if (id.startsWith(SPELL_PREFIX) || id.startsWith(EAR_PREFIX + SPELL_PREFIX)) return 'spell'
  return isNamingTaskId(id) ? 'name' : 'play'
}

/** "ear:chord:…" → "ear:name:chord:…", "chord:…" → "name:chord:…". */
export function namingTaskId(id: string): string {
  return withAnswerPrefix(id, NAME_PREFIX)
}

/** The ear prefix stays in front, so heard tasks are still recognised as ear training. */
function withAnswerPrefix(id: string, prefix: string): string {
  return id.startsWith(EAR_PREFIX) ? EAR_PREFIX + prefix + id.slice(EAR_PREFIX.length) : prefix + id
}

export function isNamingTaskId(id: string): boolean {
  return id.startsWith(NAME_PREFIX) || id.startsWith(EAR_PREFIX + NAME_PREFIX)
}

/** The play-mode ID a named or spelled task was derived from, e.g. for reading it back. */
export function withoutNamingPrefix(id: string): string {
  for (const prefix of [NAME_PREFIX, SPELL_PREFIX]) {
    if (id.startsWith(prefix)) return id.slice(prefix.length)
    if (id.startsWith(EAR_PREFIX + prefix)) return EAR_PREFIX + id.slice(EAR_PREFIX.length + prefix.length)
  }
  return id
}

/**
 * The answer buttons to offer, the same for all tasks of a session, so the
 * choice does not give the answer away.
 */
export interface AnswerOptions {
  intervals?: IntervalName[]
  qualities?: ChordQuality[]
  inversions?: Inversion[]
  degrees?: Degree[]
}

/** What is asked, the buttons to answer with, and the expected answer. */
export type Question =
  /** A note name. `enharmonic`: by ear any spelling counts, a sound has none. */
  | { kind: 'note'; expected: PitchClass; enharmonic: boolean }
  /** The tonic of a key shown by its signature; whether major or minor is given. */
  | { kind: 'key'; expected: PitchClass; mode: Mode }
  /** A heard scale: major or minor. */
  | { kind: 'mode'; expected: Mode }
  | { kind: 'interval'; expected: IntervalName; options: IntervalName[] }
  | {
      kind: 'chord'
      expected: { root: PitchClass; quality: ChordQuality; inversion: Inversion }
      qualities: ChordQuality[]
      inversions: Inversion[]
      enharmonic: boolean
    }
  /** A chord shown in a key: which degree, and which inversion. */
  | { kind: 'degree'; key: Key; expected: { degree: Degree; inversion: Inversion }; degrees: Degree[]; inversions: Inversion[] }
  /**
   * Tapping the notes of what is named, in order. `knownLength`: the number of notes
   * follows from the task (a triad has three), so the answer is checked once it is
   * complete; a key's accidentals are checked on request, as their number is the question.
   * `heard`: a dictation. Without a hint note there is no spelling to go by, so
   * then any spelling counts (`enharmonic`).
   */
  | { kind: 'spell'; target: SpellTarget; expected: PitchClass[]; knownLength: boolean; heard?: boolean; enharmonic?: boolean }

export type SpellTarget = 'chord' | 'scale' | 'signature' | 'interval'

export type Answer =
  | { kind: 'note'; pitchClass: PitchClass }
  | { kind: 'key'; tonic: PitchClass }
  | { kind: 'mode'; mode: Mode }
  | { kind: 'interval'; interval: IntervalName }
  | { kind: 'chord'; root: PitchClass; quality: ChordQuality; inversion: Inversion }
  | { kind: 'degree'; degree: Degree; inversion: Inversion }
  | { kind: 'spell'; pitchClasses: PitchClass[] }

export function isCorrectAnswer(question: Question, answer: Answer): boolean {
  const sameNote = (a: PitchClass, b: PitchClass, enharmonic: boolean) => (enharmonic ? chroma(a) === chroma(b) : samePitchClass(a, b))
  switch (question.kind) {
    case 'note':
      return answer.kind === 'note' && sameNote(answer.pitchClass, question.expected, question.enharmonic)
    case 'key':
      return answer.kind === 'key' && samePitchClass(answer.tonic, question.expected)
    case 'mode':
      return answer.kind === 'mode' && answer.mode === question.expected
    case 'interval':
      return answer.kind === 'interval' && answer.interval === question.expected
    case 'chord': {
      const { root, quality, inversion } = question.expected
      return (
        answer.kind === 'chord' &&
        sameNote(answer.root, root, question.enharmonic) &&
        answer.quality === quality &&
        answer.inversion === inversion
      )
    }
    case 'degree':
      return answer.kind === 'degree' && answer.degree === question.expected.degree && answer.inversion === question.expected.inversion
    case 'spell':
      // Spelling is the point here: F♯ is not G♭.
      return (
        answer.kind === 'spell' &&
        answer.pitchClasses.length === question.expected.length &&
        answer.pitchClasses.every((p, i) => sameNote(p, question.expected[i], question.enharmonic ?? false))
      )
  }
}

/** Naming needs something to look at or listen to: a name prompt would give the answer. */
function namingPrompt(prompt: PromptFilter): PromptFilter {
  return prompt === 'ear' ? 'ear' : 'staff'
}

/**
 * The tasks of a category for the chosen filters. With the answer "name" they are
 * the shown or heard tasks of the play mode under their own IDs, each carrying
 * the answer buttons of the whole set.
 */
export function generateTasks<T extends Task>(exercise: Exercise<T>, filters: ExerciseFilters): Task[] {
  if (filters.answer === 'spell') {
    // Only tasks with notes to spell; a single note's name would just be repeated.
    if (!exercise.spellQuestion) return []
    // What is spelled is shown by name, or heard as a dictation. For scales "staff" chooses their key signature.
    const prompt: PromptFilter = filters.prompt === 'ear' || exercise.category === 'scales' ? filters.prompt : 'name'
    return exercise.generate({ ...filters, prompt }).map((task) => ({ ...task, id: withAnswerPrefix(task.id, SPELL_PREFIX), spelling: true }))
  }
  if (filters.answer !== 'name') return exercise.generate(filters)
  const tasks = exercise.generate({ ...filters, prompt: namingPrompt(filters.prompt) })
  const options = exercise.answerOptions?.(tasks, filters) ?? {}
  return tasks.map((task) => ({ ...task, id: namingTaskId(task.id), naming: options }))
}

/** Distinct values in first-seen order, sorted if a ranking is given. */
export function distinct<V>(values: readonly V[], order?: readonly V[]): V[] {
  const unique = [...new Set(values)]
  return order ? unique.sort((a, b) => order.indexOf(a) - order.indexOf(b)) : unique
}
