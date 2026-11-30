import { type ChordQuality, type Degree, type DegreeChordKind, type Inversion, romanNumeral } from './chords'
import type { IntervalName } from './intervals'
import type { Key } from './keys'
import { type Pitch, type PitchClass, diatonicIndex, midiOf } from './pitch'

export type NamingSystem = 'german' | 'english'

/**
 * German names are irregular around B: the English B is "H" (B♯ "His"), B♭ is "B", and the
 * flats of E and A contract ("Es", "As" instead of "Ees", "Aes").
 */
const GERMAN_SPECIAL: Record<string, string> = {
  'B:0': 'H',
  'B:1': 'His',
  'B:2': 'Hisis',
  'B:-1': 'B',
  'B:-2': 'Heses',
  'E:-1': 'Es',
  'E:-2': 'Eses',
  'A:-1': 'As',
  'A:-2': 'Asas',
}

const GERMAN_SUFFIX: Record<number, string> = { [-2]: 'eses', [-1]: 'es', 0: '', 1: 'is', 2: 'isis' }
const ENGLISH_SUFFIX: Record<number, string> = { [-2]: '♭♭', [-1]: '♭', 0: '', 1: '♯', 2: '♯♯' }

export function pitchClassName(pc: PitchClass, system: NamingSystem): string {
  if (system === 'english') return pc.letter + ENGLISH_SUFFIX[pc.accidental]
  return GERMAN_SPECIAL[`${pc.letter}:${pc.accidental}`] ?? pc.letter + GERMAN_SUFFIX[pc.accidental]
}

/** Name with scientific octave number, e.g. "Fis4". */
export function pitchName(p: Pitch, system: NamingSystem): string {
  return pitchClassName(p, system) + p.octave
}

/** "A-Dur" / "fis-Moll" (German convention: minor keys lower case) or "A major" / "F♯ minor". */
export function keyName(key: Key, system: NamingSystem): string {
  const tonic = pitchClassName(key.tonic, system)
  if (system === 'english') return `${tonic} ${key.mode}`
  return key.mode === 'major' ? `${tonic}-Dur` : `${tonic.toLowerCase()}-Moll`
}

/** "E–G–C" – used for solutions. */
export function joinNames(pitches: PitchClass[], system: NamingSystem): string {
  return pitches.map((p) => pitchClassName(p, system)).join('–')
}

const INTERVAL_NAMES_DE: Record<IntervalName, string> = {
  m2: 'kleine Sekunde',
  M2: 'große Sekunde',
  m3: 'kleine Terz',
  M3: 'große Terz',
  P4: 'reine Quarte',
  TT: 'Tritonus',
  P5: 'reine Quinte',
  m6: 'kleine Sexte',
  M6: 'große Sexte',
  m7: 'kleine Septime',
  M7: 'große Septime',
  P8: 'reine Oktave',
}

/** The UI is German; only the note names follow the chosen naming system. */
export function intervalName(name: IntervalName): string {
  return INTERVAL_NAMES_DE[name]
}

export function inversionName(inversion: Inversion): string {
  return inversion === 0 ? 'Grundstellung' : `${inversion}. Umkehrung`
}

/**
 * Short chord name: triads like keys ("C-Dur", "c-Moll", "h-vermindert"),
 * seventh chords as chord symbols ("Cmaj7", "C7", "Cm7", "Hm7♭5").
 */
export function chordSymbol(root: PitchClass, quality: ChordQuality, system: NamingSystem): string {
  const name = pitchClassName(root, system)
  switch (quality) {
    case 'major':
    case 'minor':
      return keyName({ tonic: root, mode: quality }, system)
    case 'diminished':
      return system === 'english' ? `${name} diminished` : `${name.toLowerCase()}-vermindert`
    case 'augmented':
      return system === 'english' ? `${name} augmented` : `${name}-übermäßig`
    case 'maj7':
      return `${name}maj7`
    case 'dom7':
      return `${name}7`
    case 'min7':
      return `${name}m7`
    case 'halfdim7':
      return `${name}m7♭5`
    case 'sus2':
    case 'sus4':
      return `${name}${quality}`
  }
}

const QUALITY_NAMES: Record<ChordQuality, string> = {
  major: 'Dur-Dreiklang',
  minor: 'Moll-Dreiklang',
  diminished: 'verminderter Dreiklang',
  augmented: 'übermäßiger Dreiklang',
  maj7: 'großer Dur-Septakkord',
  dom7: 'Dominantseptakkord',
  min7: 'Moll-Septakkord',
  halfdim7: 'halbverminderter Septakkord',
  sus2: 'sus2-Akkord: Sekunde statt Terz',
  sus4: 'sus4-Akkord: Quarte statt Terz',
}

const DEGREE_KIND_NAMES: Record<DegreeChordKind, string> = {
  triad: 'Dreiklang',
  seventh: 'Septakkord',
  sus2: 'sus2-Akkord',
  sus4: 'sus4-Akkord',
}

/** How a degree chord is asked for: "Dreiklang", "Septakkord", "sus4-Akkord". */
export function degreeChordKindName(kind: DegreeChordKind): string {
  return DEGREE_KIND_NAMES[kind]
}

/** "Dominantseptakkord" – what kind of chord it is. */
export function chordQualityName(quality: ChordQuality): string {
  return QUALITY_NAMES[quality]
}

/** "D-Dur, 1. Umkehrung" / "C7, 3. Umkehrung". */
export function chordName(root: PitchClass, quality: ChordQuality, inversion: Inversion, system: NamingSystem): string {
  return `${chordSymbol(root, quality, system)}, ${inversionName(inversion)}`
}

/** "Stufe II in C-Dur". */
export function degreeName(degree: Degree, key: Key, system: NamingSystem): string {
  return `Stufe ${romanNumeral(degree)} in ${keyName(key, system)}`
}

const INTERVAL_BASE_NAMES = ['Prime', 'Sekunde', 'Terz', 'Quarte', 'Quinte', 'Sexte', 'Septime', 'Oktave']
/** Semitones of the reference size: perfect for prime, fourth, fifth, octave; major for the others. */
const REFERENCE_SEMITONES = [0, 2, 4, 5, 7, 9, 11, 12]
const PERFECT_STEPS = new Set([0, 3, 4, 7])

/**
 * The spelled interval between two notes, e.g. "große Terz" (C–E) or
 * "verminderte Quinte" (H–F). Letters decide the number, semitones the size.
 */
export function spelledIntervalName(lower: Pitch, upper: Pitch): string {
  const steps = diatonicIndex(upper) - diatonicIndex(lower)
  if (steps < 0 || steps > 7) return `${steps + 1}. Stufe`
  const deviation = midiOf(upper) - midiOf(lower) - REFERENCE_SEMITONES[steps]
  const sizes = PERFECT_STEPS.has(steps)
    ? { [-1]: 'verminderte', 0: 'reine', 1: 'übermäßige' }
    : { [-2]: 'verminderte', [-1]: 'kleine', 0: 'große', 1: 'übermäßige' }
  const size = (sizes as Record<number, string>)[deviation]
  return size ? `${size} ${INTERVAL_BASE_NAMES[steps]}` : INTERVAL_BASE_NAMES[steps]
}
