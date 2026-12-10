import {
  type Accidental,
  HIGHEST_PIANO_KEY,
  LOWEST_PIANO_KEY,
  type PitchClass,
  type Pitch,
  LETTERS,
  chroma,
  letterIndex,
  letterSemitones,
  mod,
  parsePitchClass,
  pitchClassId,
  pitchForMidi,
} from './pitch'

export type Mode = 'major' | 'minor'

/** Minor always means natural minor for now (harmonic/melodic come later). */
export interface Key {
  tonic: PitchClass
  mode: Mode
}

const MAJOR_STEPS = [2, 2, 1, 2, 2, 2, 1]
const NATURAL_MINOR_STEPS = [2, 1, 2, 2, 1, 2, 2]

/** Tonics ordered by key signature, index 0 = 7 flats … index 14 = 7 sharps. */
const MAJOR_TONICS = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#']
const MINOR_TONICS = ['Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'A#']

export const ALL_KEYS: readonly Key[] = [
  ...MAJOR_TONICS.map((t) => ({ tonic: parsePitchClass(t), mode: 'major' as const })),
  ...MINOR_TONICS.map((t) => ({ tonic: parsePitchClass(t), mode: 'minor' as const })),
]

export const C_MAJOR: Key = { tonic: { letter: 'C', accidental: 0 }, mode: 'major' }

/** E.g. "A:major", "F#:minor" – stable across language settings. */
export function keyId(key: Key): string {
  return `${pitchClassId(key.tonic)}:${key.mode}`
}

export function parseKeyId(id: string): Key {
  const [tonic, mode] = id.split(':')
  const key = { tonic: parsePitchClass(tonic), mode: mode as Mode }
  if (!ALL_KEYS.some((k) => keyId(k) === keyId(key))) throw new Error(`Unknown key: ${id}`)
  return key
}

/** Positive = number of sharps, negative = number of flats. */
export function signatureFifths(key: Key): number {
  const tonics = key.mode === 'major' ? MAJOR_TONICS : MINOR_TONICS
  return tonics.indexOf(pitchClassId(key.tonic)) - 7
}

export function accidentalCount(key: Key): number {
  return Math.abs(signatureFifths(key))
}

/** The seven scale notes, spelled with consecutive letters starting on the tonic. */
export function scalePitchClasses(key: Key): PitchClass[] {
  const steps = key.mode === 'major' ? MAJOR_STEPS : NATURAL_MINOR_STEPS
  const result: PitchClass[] = []
  let semitones = chroma(key.tonic)
  for (let degree = 0; degree < 7; degree++) {
    const letter = LETTERS[mod(letterIndex(key.tonic.letter) + degree, 7)]
    result.push({ letter, accidental: accidentalFor(letter, semitones) })
    semitones += steps[degree]
  }
  return result
}

/**
 * Minor with the raised seventh (leading tone), as used for the dominant: a minor
 * gets G♯, so V is E major. Major keys are returned unchanged.
 */
export function harmonicScalePitchClasses(key: Key): PitchClass[] {
  const scale = scalePitchClasses(key)
  if (key.mode === 'major') return scale
  const seventh = scale[6]
  return [...scale.slice(0, 6), { ...seventh, accidental: (seventh.accidental + 1) as Accidental }]
}

function accidentalFor(letter: (typeof LETTERS)[number], targetChroma: number): Accidental {
  // Normalise into -6..5 so that e.g. B# (letter B, target 0) yields +1 rather than -11.
  const diff = mod(targetChroma - letterSemitones(letter) + 6, 12) - 6
  if (diff < -2 || diff > 2) throw new Error(`No spelling of ${targetChroma} on ${letter}`)
  return diff as Accidental
}

/**
 * Spell a key number the way it is written in the given key: scale notes use the
 * scale spelling (F♯ in G major, G♭ in D♭ major, C♭ in G♭ major); other notes use
 * sharps in sharp keys and flats in flat keys.
 */
export function spellInKey(midi: number, key: Key): Pitch {
  const scaleNote = scalePitchClasses(key).find((pc) => chroma(pc) === mod(midi, 12))
  if (scaleNote) return pitchForMidi(midi, scaleNote)
  const useFlats = signatureFifths(key) < 0
  return pitchForMidi(midi, chromaticSpelling(mod(midi, 12), useFlats))
}

function chromaticSpelling(chromaValue: number, useFlats: boolean): PitchClass {
  const natural = LETTERS.find((l) => letterSemitones(l) === chromaValue)
  if (natural) return { letter: natural, accidental: 0 }
  const letter = LETTERS.find((l) => letterSemitones(l) === mod(chromaValue + (useFlats ? 1 : -1), 12))!
  return { letter, accidental: useFlats ? -1 : 1 }
}

/** Keys whose signature has at most `max` accidentals. */
export function keysWithMaxAccidentals(max: number): Key[] {
  return ALL_KEYS.filter((k) => accidentalCount(k) <= max)
}

/** Major and its relative minor share the signature – useful for grouping in pickers. */
export function relativeKey(key: Key): Key {
  const fifths = signatureFifths(key)
  const tonics = key.mode === 'major' ? MINOR_TONICS : MAJOR_TONICS
  return { tonic: parsePitchClass(tonics[fifths + 7]), mode: key.mode === 'major' ? 'minor' : 'major' }
}

/** All notes of a scale across the 88 keys, spelled like the scale. */
export function scalePitchesOnPiano(scale: readonly PitchClass[]): Pitch[] {
  const pitches: Pitch[] = []
  for (let midi = LOWEST_PIANO_KEY; midi <= HIGHEST_PIANO_KEY; midi++) {
    const pc = scale.find((p) => chroma(p) === mod(midi, 12))
    if (pc) pitches.push(pitchForMidi(midi, pc))
  }
  return pitches
}

/**
 * The accidental to print before a note in the given key, or null if the key
 * signature already says it. Every note is judged on its own, without the
 * measure rule, for a running line of notes without bar lines.
 */
export function printedAccidental(pitch: Pitch, key: Key): Accidental | null {
  const signature = scalePitchClasses(key).find((pc) => pc.letter === pitch.letter)!.accidental
  return pitch.accidental === signature ? null : pitch.accidental
}
