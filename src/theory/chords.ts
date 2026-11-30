import { type Key, scalePitchClasses } from './keys'
import { type Accidental, type Pitch, type PitchClass, chroma, diatonicIndex, midiOf, mod, pitchFromDiatonicIndex, transposeOctaves } from './pitch'

/**
 * A chord is root + interval structure + inversion. All chords here are stacked
 * thirds, so the n-th chord tone is always n thirds (2n letters) above the root:
 * that spells B diminished as B–D–F, not B–D–E♯.
 */
export const CHORD_QUALITIES = ['major', 'minor', 'diminished', 'maj7', 'dom7', 'min7', 'halfdim7'] as const
export type ChordQuality = (typeof CHORD_QUALITIES)[number]

/** Semitones of the chord tones above the root. */
const STRUCTURES: Record<ChordQuality, number[]> = {
  major: [4, 7],
  minor: [3, 7],
  diminished: [3, 6],
  maj7: [4, 7, 11],
  dom7: [4, 7, 10],
  min7: [3, 7, 10],
  halfdim7: [3, 6, 10],
}

export type ChordSize = 'triad' | 'seventh'
export const CHORD_SIZES: readonly ChordSize[] = ['triad', 'seventh']

export function chordSize(quality: ChordQuality): ChordSize {
  return STRUCTURES[quality].length === 2 ? 'triad' : 'seventh'
}

/** A seventh chord has a 3rd inversion (seventh in the bass), a triad does not. */
export const INVERSIONS = [0, 1, 2, 3] as const
export type Inversion = (typeof INVERSIONS)[number]

export function inversionsOf(quality: ChordQuality): Inversion[] {
  return INVERSIONS.filter((i) => i <= STRUCTURES[quality].length)
}

/** Chord tones in root position, starting at the given root. */
export function chordTones(root: Pitch, quality: ChordQuality): Pitch[] {
  const tones = STRUCTURES[quality].map((semitones, i) => {
    const natural = pitchFromDiatonicIndex(diatonicIndex(root) + 2 * (i + 1))
    const accidental = midiOf(root) + semitones - midiOf(natural)
    if (accidental < -2 || accidental > 2) throw new Error(`Chord tone not writable: ${quality} on ${root.letter}`)
    return { ...natural, accidental: accidental as Accidental }
  })
  return [root, ...tones]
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

/** Scale degree 1–7, written as Roman numeral I–VII. */
export type Degree = 1 | 2 | 3 | 4 | 5 | 6 | 7
export const DEGREES: readonly Degree[] = [1, 2, 3, 4, 5, 6, 7]
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']

export function romanNumeral(degree: Degree): string {
  return ROMAN[degree - 1]
}

export interface DiatonicChord {
  degree: Degree
  root: PitchClass
  quality: ChordQuality
}

/**
 * The chord on a scale degree, built only from notes of the scale
 * (C major: I = C–E–G, II = D–F–A, VII = H–D–F diminished).
 */
export function diatonicChord(key: Key, degree: Degree, size: ChordSize): DiatonicChord {
  const scale = scalePitchClasses(key)
  const root = scale[degree - 1]
  const count = size === 'triad' ? 2 : 3
  const semitones = Array.from({ length: count }, (_, i) => mod(chroma(scale[(degree - 1 + 2 * (i + 1)) % 7]) - chroma(root), 12))
  const quality = CHORD_QUALITIES.find((q) => STRUCTURES[q].join() === semitones.join())
  if (!quality) throw new Error(`No chord quality for ${semitones.join()}`)
  return { degree, root, quality }
}
