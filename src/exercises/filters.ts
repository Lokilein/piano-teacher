import {
  type ChordSize,
  type Clef,
  type Degree,
  type Direction,
  type IntervalName,
  type Inversion,
  type Key,
  type Mode,
  type RangeFilter,
  CLEFS,
  INTERVAL_NAMES,
  keysWithMaxAccidentals,
  parseKeyId,
} from '@/theory'

export type KeyFilter = { kind: 'single'; keyId: string } | { kind: 'maxAccidentals'; max: number }
export type ClefFilter = Clef | 'both'
export type PromptFilter = 'staff' | 'name' | 'both'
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
}

export const BASE_FILTERS: ExerciseFilters = {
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
}

export function selectedKeys(filter: KeyFilter, modes?: readonly Mode[]): Key[] {
  const keys = filter.kind === 'single' ? [parseKeyId(filter.keyId)] : keysWithMaxAccidentals(filter.max)
  return modes ? keys.filter((k) => modes.includes(k.mode)) : keys
}

export function selectedClefs(filter: ClefFilter): Clef[] {
  return filter === 'both' ? [...CLEFS] : [filter]
}

export function selectedDirections(filter: DirectionFilter): Direction[] {
  return filter === 'both' ? ['up', 'down'] : [filter]
}

export function includesStaffPrompts(filter: PromptFilter): boolean {
  return filter !== 'name'
}

export function includesNamePrompts(filter: PromptFilter): boolean {
  return filter !== 'staff'
}
