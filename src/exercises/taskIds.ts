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
import { EAR_PREFIX, isEarTaskId } from './types'
import { answerModeOfTaskId, withoutNamingPrefix } from './naming'

/**
 * What a stored task ID stands for. The statistics only keep IDs, so they are
 * read back here – next to the exercises that define their format.
 */
export type TaskDescription = TaskKind & {
  /** Ear training: the task was heard, not read. */
  ear?: boolean
  /** Ear training, notes: the tonic was played first. */
  reference?: boolean
  /** Named without the piano instead of played. */
  named?: boolean
  /** Its notes were tapped without the piano. */
  spelled?: boolean
}

type TaskKind =
  | { category: 'notes'; pitchClass: PitchClass; pitch?: Pitch; clef?: Clef }
  /** `signature`: its accidentals were asked, not its notes. */
  | { category: 'scales'; key: Key; signature?: boolean }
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
  const mode = answerModeOfTaskId(id)
  if (mode !== 'play') {
    const task = parseTaskId(withoutNamingPrefix(id))
    return task && { ...task, ...(mode === 'name' ? { named: true } : { spelled: true }) }
  }
  try {
    if (!isEarTaskId(id)) return parse(id.split(':'))
    const parts = id.slice(EAR_PREFIX.length).split(':')
    if (parts[0] === 'note') return { ...parseEarNote(parts[1]), ear: true, ...(parts[2] === 'ref' ? { reference: true } : {}) }
    const task = parse(parts)
    return task && { ...task, ear: true }
  } catch {
    return null
  }
}

/** "ear:note:C" (any octave) or "ear:note:C4" (exact key), ":ref" with reference tone – heard notes have no clef. */
function parseEarNote(id: string): TaskKind {
  if (!/\d$/.test(id)) return { category: 'notes', pitchClass: parsePitchClass(id) }
  const pitch = parsePitch(id)
  return { category: 'notes', pitchClass: pitch, pitch }
}

function parse(parts: string[]): TaskKind | null {
  const [category, ...rest] = parts
  switch (category) {
    case 'note': {
      if (rest.length === 1) return { category: 'notes', pitchClass: parsePitchClass(rest[0]) }
      const pitch = parsePitch(rest[0])
      return { category: 'notes', pitchClass: pitch, pitch, clef: clef(rest[1]) }
    }
    case 'scale': {
      const key = parseKeyId(`${rest[0]}:${rest[1]}`)
      return rest[2] === 'sig' ? { category: 'scales', key, signature: true } : { category: 'scales', key }
    }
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
function parseDegreeChord([tonic, mode, deg, kind, inv]: string[]): TaskKind | null {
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
