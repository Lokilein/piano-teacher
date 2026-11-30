import { type Key, scalePitchClasses } from './keys'
import { type Accidental, type Pitch, type PitchClass, chroma, diatonicIndex, midiOf, mod, pitchFromDiatonicIndex, transposeOctaves } from './pitch'

/**
 * A chord is root + interval structure + inversion. Each chord tone is given as
 * letter steps and semitones above the root, so it is always spelled right:
 * B diminished = B–D–F (not B–D–E♯), Csus4 = C–F–G.
 */
export const CHORD_QUALITIES = ['major', 'minor', 'diminished', 'augmented', 'maj7', 'dom7', 'min7', 'halfdim7', 'sus2', 'sus4'] as const
export type ChordQuality = (typeof CHORD_QUALITIES)[number]

interface ChordTone {
  /** Letter steps above the root: 2 = third, 4 = fifth … */
  steps: number
  semitones: number
}
const third = (semitones: number): ChordTone => ({ steps: 2, semitones })
const fifth = (semitones: number): ChordTone => ({ steps: 4, semitones })
const seventh = (semitones: number): ChordTone => ({ steps: 6, semitones })

const STRUCTURES: Record<ChordQuality, ChordTone[]> = {
  major: [third(4), fifth(7)],
  minor: [third(3), fifth(7)],
  diminished: [third(3), fifth(6)],
  augmented: [third(4), fifth(8)],
  maj7: [third(4), fifth(7), seventh(11)],
  dom7: [third(4), fifth(7), seventh(10)],
  min7: [third(3), fifth(7), seventh(10)],
  halfdim7: [third(3), fifth(6), seventh(10)],
  // "Suspended": the third is replaced by the second or fourth.
  sus2: [{ steps: 1, semitones: 2 }, fifth(7)],
  sus4: [{ steps: 3, semitones: 5 }, fifth(7)],
}

/** How chords are chosen in the filter; augmented triads are no degree chord, so they are their own group. */
export type ChordSize = 'triad' | 'seventh' | 'sus' | 'augmented'
export const CHORD_SIZES: readonly ChordSize[] = ['triad', 'seventh', 'sus', 'augmented']

export function chordSize(quality: ChordQuality): ChordSize {
  if (quality === 'sus2' || quality === 'sus4') return 'sus'
  if (quality === 'augmented') return 'augmented'
  return STRUCTURES[quality].length === 2 ? 'triad' : 'seventh'
}

/** How a degree chord is asked for: "Stufe V in C-Dur, Septakkord" or "…, sus4". */
export type DegreeChordKind = 'triad' | 'seventh' | 'sus2' | 'sus4'
export const DEGREE_CHORD_KINDS: readonly DegreeChordKind[] = ['triad', 'seventh', 'sus2', 'sus4']

/** Augmented triads do not occur in major or natural minor, so they have no degree kind. */
export function degreeChordKinds(size: ChordSize): DegreeChordKind[] {
  if (size === 'augmented') return []
  return size === 'sus' ? ['sus2', 'sus4'] : [size]
}

const KIND_QUALITIES: Record<DegreeChordKind, ChordQuality[]> = {
  triad: ['major', 'minor', 'diminished'],
  seventh: ['maj7', 'dom7', 'min7', 'halfdim7'],
  sus2: ['sus2'],
  sus4: ['sus4'],
}

/** A seventh chord has a 3rd inversion (seventh in the bass), a triad does not. */
export const INVERSIONS = [0, 1, 2, 3] as const
export type Inversion = (typeof INVERSIONS)[number]

/**
 * Sus and augmented chords only in root position: inverted they lie on the same keys
 * as another chord of their kind (Csus2 1st inversion D–G–C = Gsus4 2nd inversion;
 * C+ 1st inversion E–G♯–C = E+ E–G♯–B♯) and could not be told apart.
 */
export function inversionsOf(quality: ChordQuality): Inversion[] {
  if (chordSize(quality) === 'sus' || quality === 'augmented') return [0]
  return INVERSIONS.filter((i) => i <= STRUCTURES[quality].length)
}

/** False if a chord tone would need a triple sharp or flat (e.g. H♯ augmented). */
export function isWritable(root: PitchClass, quality: ChordQuality): boolean {
  try {
    chordTones({ ...root, octave: 4 }, quality)
    return true
  } catch {
    return false
  }
}

/** Chord tones in root position, starting at the given root. */
export function chordTones(root: Pitch, quality: ChordQuality): Pitch[] {
  const tones = STRUCTURES[quality].map(({ steps, semitones }) => {
    const natural = pitchFromDiatonicIndex(diatonicIndex(root) + steps)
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
 * (C major: I = C–E–G, II = D–F–A, VII = H–D–F diminished). Null if no chord of
 * that kind fits the scale, e.g. sus4 on IV in C major would need B♭.
 */
export function diatonicChord(key: Key, degree: Degree, kind: DegreeChordKind): DiatonicChord | null {
  const scale = scalePitchClasses(key)
  const root = scale[degree - 1]
  const fits = (quality: ChordQuality) =>
    STRUCTURES[quality].every(
      ({ steps, semitones }) => mod(chroma(scale[(degree - 1 + steps) % 7]) - chroma(root), 12) === semitones,
    )
  const quality = KIND_QUALITIES[kind].find(fits)
  return quality ? { degree, root, quality } : null
}
