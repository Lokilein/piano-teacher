import { type Clef, type Key, type RangeFilter, CLEFS, keysWithMaxAccidentals, parseKeyId } from '@/theory'

export type KeyFilter = { kind: 'single'; keyId: string } | { kind: 'maxAccidentals'; max: number }
export type ClefFilter = Clef | 'both'
export type PromptFilter = 'staff' | 'name' | 'both'
/** "weighted" = weighted random: slow tasks come more often, fast ones less, but never never. */
export type SelectionMode = 'random' | 'problems' | 'weighted'

/** The filters shared by all categories; category-specific ones are added as the categories arrive. */
export interface ExerciseFilters {
  keys: KeyFilter
  clef: ClefFilter
  range: RangeFilter
  prompt: PromptFilter
  selection: SelectionMode
}

export const DEFAULT_FILTERS: ExerciseFilters = {
  keys: { kind: 'maxAccidentals', max: 0 },
  clef: 'treble',
  range: { kind: 'ledger', ledgerLines: 1 },
  prompt: 'staff',
  selection: 'random',
}

export function selectedKeys(filter: KeyFilter): Key[] {
  return filter.kind === 'single' ? [parseKeyId(filter.keyId)] : keysWithMaxAccidentals(filter.max)
}

export function selectedClefs(filter: ClefFilter): Clef[] {
  return filter === 'both' ? [...CLEFS] : [filter]
}

export function includesStaffPrompts(filter: PromptFilter): boolean {
  return filter !== 'name'
}

export function includesNamePrompts(filter: PromptFilter): boolean {
  return filter !== 'staff'
}
