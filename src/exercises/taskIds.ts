import {
  type ChordQuality,
  type DegreeChordKind,
  type Degree,
  DEGREE_CHORD_KINDS,
  DEGREES,
  diatonicChord,
  inversionsOf,
  type Clef,
  type Direction,
  type IntervalName,
  type Inversion,
  type Key,
  type Pitch,
  type PitchClass,
  CHORD_QUALITIES,
  INTERVAL_NAMES,
  INVERSIONS,
  parseKeyId,
  parsePitch,
  parsePitchClass,
} from '@/theory'
import type { PlayMode } from './filters'

/**
 * What a stored task ID stands for. The statistics only keep IDs, so they are
 * read back here – next to the exercises that define their format.
 */
export type TaskDescription =
  | { category: 'notes'; pitchClass: PitchClass; pitch?: Pitch; clef?: Clef }
  | { category: 'scales'; key: Key }
  | {
      category: 'chords'
      root: PitchClass
      quality: ChordQuality
      inversion: Inversion
      lowest?: Pitch
      clef?: Clef
      /** Set for tasks asked by degree ("Stufe II in C-Dur"). */
      degree?: { key: Key; degree: Degree; chordKind: DegreeChordKind }
    }
  | {
      category: 'intervals'
      interval: IntervalName
      direction: Direction
      start: PitchClass
      startPitch?: Pitch
      clef?: Clef
      playMode: PlayMode
    }

/** Null for IDs of an unknown format, e.g. from a later app version in an imported backup. */
export function parseTaskId(id: string): TaskDescription | null {
  try {
    return parse(id.split(':'))
  } catch {
    return null
  }
}

function parse(parts: string[]): TaskDescription | null {
  const [category, ...rest] = parts
  switch (category) {
    case 'note': {
      if (rest.length === 1) return { category: 'notes', pitchClass: parsePitchClass(rest[0]) }
      const pitch = parsePitch(rest[0])
      return { category: 'notes', pitchClass: pitch, pitch, clef: clef(rest[1]) }
    }
    case 'scale':
      return { category: 'scales', key: parseKeyId(`${rest[0]}:${rest[1]}`) }
    case 'chord': {
      if (rest[2]?.startsWith('deg')) return parseDegreeChord(rest)
      const [root, quality, inv, lowest, clefId] = rest
      const inversion = Number(inv.replace('inv', ''))
      if (!CHORD_QUALITIES.includes(quality as ChordQuality) || !INVERSIONS.includes(inversion as Inversion)) return null
      const chord = { category: 'chords' as const, root: parsePitchClass(root), quality: quality as ChordQuality, inversion: inversion as Inversion }
      return lowest ? { ...chord, lowest: parsePitch(lowest), clef: clef(clefId) } : chord
    }
    case 'interval': {
      const [interval, direction, start, ...tail] = rest
      if (!INTERVAL_NAMES.includes(interval as IntervalName) || (direction !== 'up' && direction !== 'down')) return null
      const playMode: PlayMode = tail.at(-1) === 'harm' ? 'harmonic' : 'melodic'
      const base = { category: 'intervals' as const, interval: interval as IntervalName, direction: direction as Direction, playMode }
      if (tail.length === 1) return { ...base, start: parsePitchClass(start) }
      const startPitch = parsePitch(start)
      return { ...base, start: startPitch, startPitch, clef: clef(tail[0]) }
    }
    default:
      return null
  }
}

/** "chord:C:major:deg2:triad:inv0" – the chord follows from key, degree and kind. */
function parseDegreeChord([tonic, mode, deg, kind, inv]: string[]): TaskDescription | null {
  const degree = Number(deg.replace('deg', '')) as Degree
  const inversion = Number(inv.replace('inv', '')) as Inversion
  if (!DEGREES.includes(degree) || !DEGREE_CHORD_KINDS.includes(kind as DegreeChordKind)) return null
  const key = parseKeyId(`${tonic}:${mode}`)
  const chord = diatonicChord(key, degree, kind as DegreeChordKind)
  if (!chord || !inversionsOf(chord.quality).includes(inversion)) return null
  const { root, quality } = chord
  return { category: 'chords', root, quality, inversion, degree: { key, degree, chordKind: kind as DegreeChordKind } }
}

function clef(id: string): Clef {
  if (id !== 'treble' && id !== 'bass') throw new Error(`Unknown clef ${id}`)
  return id
}
