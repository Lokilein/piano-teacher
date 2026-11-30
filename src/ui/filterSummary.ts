import type { ClefFilter, ExerciseFilters, PromptFilter, SelectionMode } from '@/exercises'
import { type NamingSystem, C_MAJOR, keyName, parseKeyId, pitchName, spellInKey } from '@/theory'

export const CLEF_LABELS: Record<ClefFilter, string> = { treble: 'Violinschlüssel', bass: 'Bassschlüssel', both: 'Violin und Bass' }
export const PROMPT_LABELS: Record<PromptFilter, string> = { staff: 'Als Note', name: 'Als Name', both: 'Note und Name' }
export const SELECTION_LABELS: Record<SelectionMode, string> = {
  random: 'Zufall',
  problems: 'Nur Problemfälle',
  weighted: 'Gewichteter Zufall',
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

export function keyLabel(midi: number, naming: NamingSystem): string {
  return pitchName(spellInKey(midi, C_MAJOR), naming)
}
