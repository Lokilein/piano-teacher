import { type Pitch, diatonicIndex, midiOf, parsePitch, transposeOctaves } from './pitch'

export type Clef = 'treble' | 'bass'
export const CLEFS: readonly Clef[] = ['treble', 'bass']

/** Bottom and top line of the five-line staff. */
const STAFF_LINES: Record<Clef, { bottom: Pitch; top: Pitch }> = {
  treble: { bottom: parsePitch('E4'), top: parsePitch('F5') },
  bass: { bottom: parsePitch('G2'), top: parsePitch('A3') },
}

/** Beyond this many ledger lines notes are written with 8va/15ma (or 8vb/15mb). */
export const MAX_DISPLAY_LEDGER_LINES = 4

/**
 * How far outside the staff a clef is still used when the user picks a free key
 * range: a few ledger lines towards the other clef, unlimited (with ottava) outwards.
 */
const INWARD_LEDGER_LIMIT = 2

/** Ledger lines needed for a note; positive above the staff, negative below. */
export function ledgerLines(pitch: Pitch, clef: Clef): number {
  const d = diatonicIndex(pitch)
  const top = diatonicIndex(STAFF_LINES[clef].top)
  const bottom = diatonicIndex(STAFF_LINES[clef].bottom)
  if (d > top) return Math.floor((d - top) / 2)
  if (d < bottom - 1) return -Math.floor((bottom - d) / 2)
  return 0
}

export interface StaffPlacement {
  /** The pitch as drawn on the staff. */
  written: Pitch
  /** Octave transposition sign: 1 = 8va, 2 = 15ma, -1 = 8vb, -2 = 15mb. */
  ottava: number
}

/** Shift extreme notes by octaves until they need at most MAX_DISPLAY_LEDGER_LINES. */
export function placeOnStaff(pitch: Pitch, clef: Clef): StaffPlacement {
  let written = pitch
  let ottava = 0
  while (ledgerLines(written, clef) > MAX_DISPLAY_LEDGER_LINES && ottava < 2) {
    written = transposeOctaves(written, -1)
    ottava++
  }
  while (ledgerLines(written, clef) < -MAX_DISPLAY_LEDGER_LINES && ottava > -2) {
    written = transposeOctaves(written, 1)
    ottava--
  }
  return { written, ottava }
}

/** Common ottava for a group of notes (a chord or interval is shifted as a whole). */
export function placeGroupOnStaff(pitches: Pitch[], clef: Clef): { written: Pitch[]; ottava: number } {
  const ottavas = pitches.map((p) => placeOnStaff(p, clef).ottava)
  const ottava = ottavas.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0)
  return { written: pitches.map((p) => transposeOctaves(p, -ottava)), ottava }
}

export type RangeFilter =
  | { kind: 'ledger'; ledgerLines: number }
  | { kind: 'keys'; low: number; high: number }

/** Whether a note belongs to the chosen range when read in the given clef. */
export function isInRange(pitch: Pitch, clef: Clef, range: RangeFilter): boolean {
  const ledger = ledgerLines(pitch, clef)
  if (range.kind === 'ledger') return Math.abs(ledger) <= range.ledgerLines
  const midi = midiOf(pitch)
  if (midi < range.low || midi > range.high) return false
  return clef === 'treble' ? ledger >= -INWARD_LEDGER_LIMIT : ledger <= INWARD_LEDGER_LIMIT
}

/** A readable clef for notes that were not asked on a staff (e.g. a chord by name). */
export function clefFor(pitches: readonly Pitch[]): Clef {
  const average = pitches.reduce((sum, p) => sum + midiOf(p), 0) / Math.max(1, pitches.length)
  return average >= 60 ? 'treble' : 'bass'
}
