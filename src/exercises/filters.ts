import {
  type ChordSize,
  type Clef,
  type Degree,
  type Direction,
  type IntervalName,
  type Inversion,
  type Key,
  type ChordStyle,
  type Mode,
  type RangeFilter,
  CLEFS,
  INTERVAL_NAMES,
  keysWithMaxAccidentals,
  parseKeyId,
} from '@/theory'

export type KeyFilter =
  | { kind: 'single'; keyId: string }
  /** Any choice of keys, e.g. all keys with one accidental. */
  | { kind: 'list'; keyIds: string[] }
  | { kind: 'maxAccidentals'; max: number }
export type ClefFilter = Clef | 'both'
/** "ear": the task is only played (ear training) – not timed, only right or wrong. */
export type PromptFilter = 'staff' | 'name' | 'both' | 'ear'
/** Ear training: must the answer be in the octave that was played? */
export type EarOctave = 'any' | 'exact'
/**
 * "play": on the piano (or screen keyboard). Without the piano: "name" what is
 * shown or heard, or "spell" what is named by tapping its notes.
 */
export type AnswerMode = 'play' | 'name' | 'spell'
/** "weighted" = weighted random: slow tasks come more often, fast ones less, but never never. */
export type SelectionMode = 'random' | 'problems' | 'weighted'
export type DirectionFilter = Direction | 'both'
export type PlayMode = 'melodic' | 'harmonic'
/** Chords: asking by scale degree ("Stufe II in C-Dur") is optional. */
export type DegreePromptFilter = 'off' | 'also' | 'only'

/**
 * All filters in one flat structure. Each category uses the ones that apply to it;
 * stored filters are merged with the defaults, so new fields need no migration.
 */
export interface ExerciseFilters {
  answer: AnswerMode
  keys: KeyFilter
  clef: ClefFilter
  range: RangeFilter
  prompt: PromptFilter
  selection: SelectionMode
  /** Scales and chords: major and/or minor. */
  modes: Mode[]
  /** Chords */
  inversions: Inversion[]
  /** Chords: triads and/or seventh chords. */
  chordSizes: ChordSize[]
  /** Chords: the scale degrees whose chords are practised; [1] = the chord on the tonic only. */
  degrees: Degree[]
  degreePrompts: DegreePromptFilter
  /** Intervals */
  intervals: IntervalName[]
  direction: DirectionFilter
  /** Only intervals whose upper and lower note both belong to the key. */
  diatonicOnly: boolean
  playMode: PlayMode
  /** Ear training */
  earOctave: EarOctave
  /** Show the note to start from (scales, chords, intervals). */
  earHint: boolean
  /**
   * Notes by ear: play the tonic of the key first. Without it, naming a single
   * note needs absolute pitch; with it, it is relative hearing.
   */
  earReference: boolean
  /** Ear training, chords: how the chord is played to me. */
  chordStyle: ChordStyle
}

export const BASE_FILTERS: ExerciseFilters = {
  answer: 'play',
  keys: { kind: 'maxAccidentals', max: 2 },
  clef: 'both',
  range: { kind: 'ledger', ledgerLines: 2 },
  prompt: 'both',
  selection: 'random',
  modes: ['major', 'minor'],
  inversions: [0, 1, 2, 3],
  chordSizes: ['triad'],
  degrees: [1],
  degreePrompts: 'off',
  intervals: [...INTERVAL_NAMES],
  direction: 'up',
  diatonicOnly: false,
  playMode: 'melodic',
  earOctave: 'any',
  earHint: true,
  earReference: true,
  chordStyle: 'togetherThenBroken',
}

export function selectedKeys(filter: KeyFilter, modes?: readonly Mode[]): Key[] {
  const keys = chosenKeys(filter)
  return modes ? keys.filter((k) => modes.includes(k.mode)) : keys
}

function chosenKeys(filter: KeyFilter): Key[] {
  switch (filter.kind) {
    case 'single':
      return [parseKeyId(filter.keyId)]
    case 'list':
      return filter.keyIds.map(parseKeyId)
    case 'maxAccidentals':
      return keysWithMaxAccidentals(filter.max)
  }
}

export function selectedClefs(filter: ClefFilter): Clef[] {
  return filter === 'both' ? [...CLEFS] : [filter]
}

export function selectedDirections(filter: DirectionFilter): Direction[] {
  return filter === 'both' ? ['up', 'down'] : [filter]
}

export function includesStaffPrompts(filter: PromptFilter): boolean {
  return filter === 'staff' || filter === 'both'
}

export function includesNamePrompts(filter: PromptFilter): boolean {
  return filter === 'name' || filter === 'both'
}
