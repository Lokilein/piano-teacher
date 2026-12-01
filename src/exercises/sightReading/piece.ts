import type { Clef, Degree, Key, Mode, Pitch, TimeSignature } from '@/theory'

/**
 * A generated piece for sight-reading: 1–4 measures in one key and time signature,
 * one part per hand. Times are in ticks (sixteenths) from the start of the piece.
 */
export interface Piece {
  key: Key
  time: TimeSignature
  measures: number
  /** One chord per measure, as scale degree. */
  harmony: Degree[]
  parts: Part[]
}

export type Hand = 'right' | 'left'

export interface Part {
  hand: Hand
  clef: Clef
  events: PieceEvent[]
}

export interface PieceEvent {
  tick: number
  duration: number
  /** Empty = rest; several = interval or chord played together. */
  pitches: Pitch[]
}

export const isRest = (event: PieceEvent) => event.pitches.length === 0

/** Which hands play: one staff (treble or bass) or the grand staff. */
export type Hands = 'right' | 'left' | 'both'
export const HANDS: readonly Hands[] = ['right', 'left', 'both']

/** 1 quarters and rests · 2 plus halves and wholes · 3 plus eighths · 4 plus sixteenths. */
export type RhythmLevel = 1 | 2 | 3 | 4
export const RHYTHM_LEVELS: readonly RhythmLevel[] = [1, 2, 3, 4]

/** One single note · the five notes under the hand from the tonic · two octaves per hand. */
export type NoteRange = 'single' | 'fiveFinger' | 'twoOctaves'
export const NOTE_RANGES: readonly NoteRange[] = ['single', 'fiveFinger', 'twoOctaves']

/** Single notes only, or also harmonic intervals, or also closed triads. */
export type Texture = 'single' | 'intervals' | 'chords'
export const TEXTURES: readonly Texture[] = ['single', 'intervals', 'chords']

/** What a piece is generated from. */
export interface PieceSettings {
  measures: number
  /** Ids like "3/4"; each piece uses one of them. */
  timeSignatures: string[]
  hands: Hands
  rhythm: RhythmLevel
  range: NoteRange
  texture: Texture
  /** Keys with this many accidentals (sharps or flats). */
  accidentals: number[]
  modes: Mode[]
}
