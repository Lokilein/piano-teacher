import { type IntervalName, transpose } from './intervals'
import { type Pitch, midiOf, transposeOctaves } from './pitch'

/**
 * A chord is root + interval structure + inversion. New chord types (seventh,
 * diminished, sus …) only need a new entry here.
 */
export const CHORD_QUALITIES = ['major', 'minor'] as const
export type ChordQuality = (typeof CHORD_QUALITIES)[number]

const STRUCTURES: Record<ChordQuality, IntervalName[]> = {
  major: ['M3', 'P5'],
  minor: ['m3', 'P5'],
}

export const INVERSIONS = [0, 1, 2] as const
export type Inversion = (typeof INVERSIONS)[number]

/** Chord tones in root position, starting at the given root. */
export function chordTones(root: Pitch, quality: ChordQuality): Pitch[] {
  return [root, ...STRUCTURES[quality].map((interval) => transpose(root, interval)!)]
}

/**
 * Close-position voicing from the lowest note upwards. Each inversion moves the
 * lowest note up an octave: C major 1st inversion = E–G–C.
 */
export function chordVoicing(root: Pitch, quality: ChordQuality, inversion: Inversion): Pitch[] {
  const tones = chordTones(root, quality)
  for (let i = 0; i < inversion; i++) tones.push(transposeOctaves(tones.shift()!, 1))
  return tones
}

/** Semitone distances from the lowest note – the shape that must be played in any octave. */
export function voicingShape(voicing: Pitch[]): number[] {
  const bass = midiOf(voicing[0])
  return voicing.map((p) => midiOf(p) - bass)
}
