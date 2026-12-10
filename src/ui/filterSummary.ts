import type {
  AnswerMode,
  Category,
  ClefFilter,
  DegreePromptFilter,
  DirectionFilter,
  EarOctave,
  ExerciseFilters,
  PlayMode,
  PromptFilter,
  SelectionMode,
} from '@/exercises'
import {
  type ChordSize,
  type ChordStyle,
  type Degree,
  type IntervalName,
  type Inversion,
  type Mode,
  type NamingSystem,
  C_MAJOR,
  CHORD_SIZES,
  DEGREES,
  INVERSIONS,
  INTERVAL_NAMES,
  intervalName,
  inversionName,
  keyName,
  parseKeyId,
  pitchName,
  romanNumeral,
  spellInKey,
} from '@/theory'

export const CLEF_LABELS: Record<ClefFilter, string> = { treble: 'Violinschlüssel', bass: 'Bassschlüssel', both: 'Violin und Bass' }
export const SELECTION_LABELS: Record<SelectionMode, string> = {
  random: 'Zufall',
  problems: 'Nur Problemfälle',
  weighted: 'Gewichteter Zufall',
}
export const ANSWER_LABELS: Record<AnswerMode, string> = {
  play: 'Am Klavier spielen',
  name: 'Benennen (ohne Klavier)',
  spell: 'Töne antippen (ohne Klavier)',
}
export const MODE_LABELS: Record<Mode, string> = { major: 'Dur', minor: 'Moll' }
export const DIRECTION_LABELS: Record<DirectionFilter, string> = { up: 'Aufwärts', down: 'Abwärts', both: 'Auf- und abwärts' }
export const PLAY_MODE_LABELS: Record<PlayMode, string> = {
  melodic: 'Nacheinander (melodisch)',
  harmonic: 'Zusammen (harmonisch)',
}

/** The prompt options read differently per category ("Als Note" vs. "Über Vorzeichen"). */
export const PROMPT_LABELS: Record<Category, Record<PromptFilter, string>> = {
  notes: { staff: 'Als Note', name: 'Als Name', both: 'Note und Name', ear: 'Hören' },
  scales: { staff: 'Über Vorzeichen', name: 'Über Namen', both: 'Vorzeichen und Name', ear: 'Hören' },
  chords: { staff: 'Als Noten', name: 'Als Akkordname', both: 'Noten und Name', ear: 'Hören' },
  intervals: { staff: 'Als Noten', name: 'Als Name', both: 'Noten und Name', ear: 'Hören' },
}

export const EAR_OCTAVE_LABELS: Record<EarOctave, string> = { any: 'Beliebige Oktave', exact: 'Genau die gehörte Taste' }
export const EAR_HINT_LABELS = { true: 'Startton anzeigen', false: 'Nur hören' } as const
export const EAR_REFERENCE_LABELS = { true: 'Erst den Grundton der Tonart', false: 'Ohne (absolutes Hören)' } as const
export const CHORD_STYLE_LABELS: Record<ChordStyle, string> = {
  together: 'Zusammen',
  broken: 'Gebrochen',
  togetherThenBroken: 'Erst zusammen, dann gebrochen',
}

/** One-line descriptions of the current filter values, shown on the collapsed rows. */
export function keysSummary(filters: ExerciseFilters, naming: NamingSystem): string {
  if (filters.keys.kind === 'single') return keyName(parseKeyId(filters.keys.keyId), naming)
  if (filters.keys.kind === 'list') return filters.keys.keyIds.map((id) => keyName(parseKeyId(id), naming)).join(', ')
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
  if (inversions.length === INVERSIONS.length) return 'Alle'
  return [...inversions].sort().map(inversionName).join(', ')
}

export const CHORD_SIZE_LABELS: Record<ChordSize, string> = { triad: 'Dreiklänge', seventh: 'Septakkorde', sus: 'sus-Akkorde',
  augmented: 'Übermäßige Dreiklänge',
}

export function chordSizesSummary(sizes: readonly ChordSize[]): string {
  const labels = CHORD_SIZES.filter((s) => sizes.includes(s)).map((s) => CHORD_SIZE_LABELS[s])
  return labels.length === 1 ? labels[0] : `${labels.slice(0, -1).join(', ')} und ${labels.at(-1)}`
}

export function degreesSummary(degrees: readonly Degree[]): string {
  if (degrees.length === DEGREES.length) return 'Alle Stufen (I–VII)'
  if (degrees.length === 1 && degrees[0] === 1) return 'Nur I (auf dem Grundton)'
  return [...degrees].sort().map(romanNumeral).join(', ')
}

export const DEGREE_PROMPT_LABELS: Record<DegreePromptFilter, string> = {
  off: 'Nein',
  also: 'Zusätzlich',
  only: 'Nur nach Stufe',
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
