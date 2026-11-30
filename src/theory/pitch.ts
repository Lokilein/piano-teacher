/**
 * Written pitches. MIDI only knows key numbers; the app always works with a
 * spelled note (letter + accidental + octave) and derives the key number from it,
 * so that F♯ and G♭ are different notes that hit the same key.
 */

export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const
export type Letter = (typeof LETTERS)[number]

/** Semitone offset: -2 = double flat … +2 = double sharp. */
export type Accidental = -2 | -1 | 0 | 1 | 2

export interface PitchClass {
  letter: Letter
  accidental: Accidental
}

/** Octave numbers follow scientific pitch notation: C4 is middle C (MIDI 60). */
export interface Pitch extends PitchClass {
  octave: number
}

export const LOWEST_PIANO_KEY = 21 // A0
export const HIGHEST_PIANO_KEY = 108 // C8

const LETTER_SEMITONES: Record<Letter, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

export function letterIndex(letter: Letter): number {
  return LETTERS.indexOf(letter)
}

export function letterSemitones(letter: Letter): number {
  return LETTER_SEMITONES[letter]
}

/** 0–11, independent of spelling (F♯ and G♭ are both 6). */
export function chroma(pc: PitchClass): number {
  return mod(LETTER_SEMITONES[pc.letter] + pc.accidental, 12)
}

/**
 * The octave belongs to the letter, not to the sounding key:
 * C♭5 is the key B4 and B♯3 is the key C4.
 */
export function midiOf(p: Pitch): number {
  return (p.octave + 1) * 12 + LETTER_SEMITONES[p.letter] + p.accidental
}

/** Number of diatonic steps from C0 – used for staff positions and ledger lines. */
export function diatonicIndex(p: Pitch): number {
  return p.octave * 7 + letterIndex(p.letter)
}

export function pitchFromDiatonicIndex(index: number, accidental: Accidental = 0): Pitch {
  return { letter: LETTERS[mod(index, 7)], accidental, octave: Math.floor(index / 7) }
}

/** Spell a key number with a given pitch class, choosing the octave that makes it match. */
export function pitchForMidi(midi: number, pc: PitchClass): Pitch {
  if (mod(midi, 12) !== chroma(pc)) {
    throw new Error(`${pitchClassId(pc)} cannot spell MIDI ${midi}`)
  }
  const octave = (midi - LETTER_SEMITONES[pc.letter] - pc.accidental) / 12 - 1
  return { ...pc, octave }
}

export function transposeOctaves(p: Pitch, octaves: number): Pitch {
  return { ...p, octave: p.octave + octaves }
}

export function samePitchClass(a: PitchClass, b: PitchClass): boolean {
  return a.letter === b.letter && a.accidental === b.accidental
}

const ACCIDENTAL_IDS: Record<Accidental, string> = { [-2]: 'bb', [-1]: 'b', 0: '', 1: '#', 2: '##' }

/** Stable, language-independent identifier, e.g. "F#", "Bb". Used in task IDs. */
export function pitchClassId(pc: PitchClass): string {
  return pc.letter + ACCIDENTAL_IDS[pc.accidental]
}

/** E.g. "F#4", "Cb5". */
export function pitchId(p: Pitch): string {
  return pitchClassId(p) + p.octave
}

export function parsePitchClass(id: string): PitchClass {
  const match = /^([A-G])(bb|b|##|#)?$/.exec(id)
  if (!match) throw new Error(`Invalid pitch class: ${id}`)
  return { letter: match[1] as Letter, accidental: parseAccidental(match[2] ?? '') }
}

export function parsePitch(id: string): Pitch {
  const match = /^([A-G](?:bb|b|##|#)?)(-?\d+)$/.exec(id)
  if (!match) throw new Error(`Invalid pitch: ${id}`)
  return { ...parsePitchClass(match[1]), octave: Number(match[2]) }
}

function parseAccidental(text: string): Accidental {
  const entry = Object.entries(ACCIDENTAL_IDS).find(([, id]) => id === text)
  return Number(entry![0]) as Accidental
}

export function isBlackKey(midi: number): boolean {
  return [1, 3, 6, 8, 10].includes(mod(midi, 12))
}

export function mod(n: number, m: number): number {
  return ((n % m) + m) % m
}
