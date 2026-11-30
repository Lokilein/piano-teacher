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
