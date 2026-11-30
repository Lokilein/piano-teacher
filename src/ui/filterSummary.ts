import type {
  Category,
  ClefFilter,
  DirectionFilter,
  ExerciseFilters,
  PlayMode,
  PromptFilter,
  SelectionMode,
} from '@/exercises'
import {
  type IntervalName,
  type Inversion,
  type Mode,
  type NamingSystem,
  C_MAJOR,
  INTERVAL_NAMES,
  intervalName,
  inversionName,
  keyName,
  parseKeyId,
  pitchName,
  spellInKey,
} from '@/theory'

export const CLEF_LABELS: Record<ClefFilter, string> = { treble: 'Violinschlüssel', bass: 'Bassschlüssel', both: 'Violin und Bass' }
export const SELECTION_LABELS: Record<SelectionMode, string> = {
  random: 'Zufall',
  problems: 'Nur Problemfälle',
  weighted: 'Gewichteter Zufall',
}
export const MODE_LABELS: Record<Mode, string> = { major: 'Dur', minor: 'Moll' }
export const DIRECTION_LABELS: Record<DirectionFilter, string> = { up: 'Aufwärts', down: 'Abwärts', both: 'Auf- und abwärts' }
export const PLAY_MODE_LABELS: Record<PlayMode, string> = {
  melodic: 'Nacheinander (melodisch)',
  harmonic: 'Zusammen (harmonisch)',
}

/** The prompt options read differently per category ("Als Note" vs. "Über Vorzeichen"). */
export const PROMPT_LABELS: Record<Category, Record<PromptFilter, string>> = {
  notes: { staff: 'Als Note', name: 'Als Name', both: 'Note und Name' },
  scales: { staff: 'Über Vorzeichen', name: 'Über Namen', both: 'Vorzeichen und Name' },
  chords: { staff: 'Als Noten', name: 'Als Akkordname', both: 'Noten und Name' },
  intervals: { staff: 'Als Noten', name: 'Als Name', both: 'Noten und Name' },
}

/** One-line descriptions of the current filter values, shown on the collapsed rows. */
export function keysSummary(filters: ExerciseFilters, naming: NamingSystem): string {
  if (filters.keys.kind === 'single') return keyName(parseKeyId(filters.keys.keyId), naming)
  return filters.keys.max === 0 ? 'Ohne Vorzeichen' : `Bis ${filters.keys.max} Vorzeichen`
}

export function rangeSummary(filters: ExerciseFilters, naming: NamingSystem): string {
  const range = filters.range
  if (range.kind === 'ledger') {
    if (range.ledgerLines === 0) return 'Nur die fünf Linien'
    return `Bis ${range.ledgerLines} Hilfslinie${range.ledgerLines > 1 ? 'n' : ''}`
  }
  return `${keyLabel(range.low, naming)} bis ${keyLabel(range.high, naming)}`
}

export function modesSummary(modes: readonly Mode[]): string {
  return modes.length === 2 ? 'Dur und Moll' : `Nur ${MODE_LABELS[modes[0]]}`
}

export function inversionsSummary(inversions: readonly Inversion[]): string {
  if (inversions.length === 3) return 'Alle'
  return [...inversions].sort().map(inversionName).join(', ')
}

export function intervalsSummary(intervals: readonly IntervalName[]): string {
  if (intervals.length === INTERVAL_NAMES.length) return 'Alle'
  if (intervals.length <= 2) return sortIntervals(intervals).map(intervalName).join(', ')
  return `${intervals.length} ausgewählt`
}

export function sortIntervals(intervals: readonly IntervalName[]): IntervalName[] {
  return [...intervals].sort((a, b) => INTERVAL_NAMES.indexOf(a) - INTERVAL_NAMES.indexOf(b))
}

export function keyLabel(midi: number, naming: NamingSystem): string {
  return pitchName(spellInKey(midi, C_MAJOR), naming)
}
