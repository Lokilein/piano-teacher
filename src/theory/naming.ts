import type { ChordQuality, Inversion } from './chords'
import type { IntervalName } from './intervals'
import type { Key } from './keys'
import type { Pitch, PitchClass } from './pitch'

export type NamingSystem = 'german' | 'english'

/**
 * German names are irregular around B: the English B is "H", B♭ is "B", and the
 * flats of E and A contract ("Es", "As" instead of "Ees", "Aes").
 */
const GERMAN_SPECIAL: Record<string, string> = {
  'B:0': 'H',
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

/** "D-Dur, 1. Umkehrung" / "fis-Moll, Grundstellung". */
export function chordName(root: PitchClass, quality: ChordQuality, inversion: Inversion, system: NamingSystem): string {
  return `${keyName({ tonic: root, mode: quality }, system)}, ${inversionName(inversion)}`
}
