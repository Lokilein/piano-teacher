import {
  type IntervalName,
  type Key,
  ALL_KEYS,
  DEGREES,
  INTERVAL_NAMES,
  accidentalCount,
  keyId,
  parseKeyId,
  relativeKey,
  signatureFifths,
} from '@/theory'
import { type ExerciseFilters, BASE_FILTERS } from './filters'
import type { Category } from './types'

/**
 * Ready-made programmes: one or more categories with fixed filters, in a
 * didactic order. Like the mix, a programme with several parts picks the
 * category first, so every part gets its share.
 */
export interface ProgrammePart {
  category: Category
  filters: ExerciseFilters
}

/** The steps of the learning path, the same for every key. */
export const PATH_STEPS = ['notesTreble', 'notesBass', 'notesBoth', 'scale', 'primaryTriads', 'inversions', 'degrees', 'intervals', 'all'] as const
export type PathStep = (typeof PATH_STEPS)[number]

/** The ear-training levels, from relative hearing with help to absolute hearing. */
export const EAR_LEVELS = [
  'intervalsWide',
  'intervalsMore',
  'intervalsUp',
  'notesReference',
  'intervalsUpDown',
  'triadsBroken',
  'triadsTogether',
  'triadInversions',
  'scales',
  'intervalsHarmonic',
  'degreeChords',
  'withoutHint',
  'absolute',
] as const
export type EarLevel = (typeof EAR_LEVELS)[number]

export type Programme =
  /** One step of the learning path for one or more keys, e.g. all keys with one sharp. */
  | { id: string; kind: 'pathStep'; keys: Key[]; step: PathStep; parts: ProgrammePart[] }
  /** Everything learned so far: all keys up to this number of accidentals. */
  | { id: string; kind: 'review'; maxAccidentals: number; parts: ProgrammePart[] }
  | { id: string; kind: 'earLevel'; level: EarLevel; parts: ProgrammePart[] }

/** One group per number of accidentals: its keys, then a review of everything up to here. */
export interface PathGroup {
  accidentals: number
  keys: Key[]
  review: Programme
}

/**
 * Keys along the circle of fifths, outwards from C: few accidentals first, sharps
 * before flats, each major key directly followed by its relative minor (same signature).
 */
export function pathKeys(): Key[] {
  const majors = ALL_KEYS.filter((k) => k.mode === 'major').sort(
    (a, b) => accidentalCount(a) - accidentalCount(b) || signatureFifths(b) - signatureFifths(a),
  )
  return majors.flatMap((major) => [major, relativeKey(major)])
}

export function learningPath(): PathGroup[] {
  const groups = new Map<number, Key[]>()
  for (const key of pathKeys()) {
    const count = accidentalCount(key)
    groups.set(count, [...(groups.get(count) ?? []), key])
  }
  return [...groups].map(([accidentals, keys]) => ({ accidentals, keys, review: review(accidentals) }))
}

export function earPath(): Programme[] {
  return EAR_LEVELS.map((level) => ({ id: `ear:${level}`, kind: 'earLevel', level, parts: earParts(level) }))
}

/** The steps of the learning path for the chosen keys, in path order. */
export function pathSteps(keys: readonly Key[]): Programme[] {
  const ordered = pathKeys().filter((k) => keys.some((chosen) => keyId(chosen) === keyId(k)))
  if (ordered.length === 0) return []
  return PATH_STEPS.map((step) => pathStep(ordered, step))
}

export function programmeById(id: string): Programme | null {
  if (id.startsWith('path:')) return pathStepById(id)
  const all = [...learningPath().map((g) => g.review), ...earPath()]
  return all.find((p) => p.id === id) ?? null
}

// Learning path ---------------------------------------------------------------

/** Several keys are joined with "+": `path:G:major+E:minor:scale`. */
const KEY_SEPARATOR = '+'

function pathStep(keys: Key[], step: PathStep): Programme {
  const id = `path:${keys.map(keyId).join(KEY_SEPARATOR)}:${step}`
  return { id, kind: 'pathStep', keys, step, parts: pathParts(keys, step) }
}

function pathStepById(id: string): Programme | null {
  const rest = id.slice('path:'.length)
  const at = rest.lastIndexOf(':')
  const step = rest.slice(at + 1) as PathStep
  if (at < 0 || !PATH_STEPS.includes(step)) return null
  try {
    const keys = rest.slice(0, at).split(KEY_SEPARATOR).map(parseKeyId)
    return pathSteps(keys).find((p) => p.kind === 'pathStep' && p.step === step) ?? null
  } catch {
    return null
  }
}

function pathParts(keys: Key[], step: PathStep): ProgrammePart[] {
  const base: ExerciseFilters = {
    ...BASE_FILTERS,
    keys: keys.length === 1 ? { kind: 'single', keyId: keyId(keys[0]) } : { kind: 'list', keyIds: keys.map(keyId) },
    modes: [...new Set(keys.map((k) => k.mode))],
  }
  switch (step) {
    case 'notesTreble':
      return [{ category: 'notes', filters: { ...base, clef: 'treble' } }]
    case 'notesBass':
      return [{ category: 'notes', filters: { ...base, clef: 'bass' } }]
    case 'notesBoth':
      return [{ category: 'notes', filters: { ...base, clef: 'both' } }]
    case 'scale':
      return [{ category: 'scales', filters: base }]
    case 'primaryTriads':
      return [{ category: 'chords', filters: chords(base, [0]) }]
    case 'inversions':
      return [{ category: 'chords', filters: chords(base, [0, 1, 2]) }]
    case 'degrees':
      return [{ category: 'chords', filters: { ...chords(base, [0]), degrees: [...DEGREES], degreePrompts: 'also' } }]
    case 'intervals':
      return [{ category: 'intervals', filters: { ...base, diatonicOnly: true } }]
    case 'all':
      return everything(base)
  }
}

/** I, IV and V: the primary triads every song in the key is built on. */
function chords(base: ExerciseFilters, inversions: ExerciseFilters['inversions']): ExerciseFilters {
  return { ...base, chordSizes: ['triad'], degrees: [1, 4, 5], inversions }
}

function everything(base: ExerciseFilters): ProgrammePart[] {
  return [
    { category: 'notes', filters: base },
    { category: 'scales', filters: base },
    { category: 'chords', filters: { ...chords(base, [0, 1, 2]), degrees: [...DEGREES], degreePrompts: 'also' } },
    { category: 'intervals', filters: { ...base, diatonicOnly: true } },
  ]
}

function review(maxAccidentals: number): Programme {
  const base: ExerciseFilters = { ...BASE_FILTERS, keys: { kind: 'maxAccidentals', max: maxAccidentals } }
  return { id: `review:${maxAccidentals}`, kind: 'review', maxAccidentals, parts: everything(base) }
}

// Ear training ----------------------------------------------------------------

const EAR_BASE: ExerciseFilters = {
  ...BASE_FILTERS,
  prompt: 'ear',
  keys: { kind: 'single', keyId: 'C:major' },
  earOctave: 'any',
  earHint: true,
  earReference: true,
}
/** C major and A minor: enough different chords and scales, no accidentals to think about. */
const NO_ACCIDENTALS = { kind: 'maxAccidentals', max: 0 } as const

/** Far apart and easy to tell: octave, fifth, major third. */
const WIDE_INTERVALS: IntervalName[] = ['P8', 'P5', 'M3']
const MORE_INTERVALS: IntervalName[] = [...WIDE_INTERVALS, 'P4', 'm3', 'M2']

function earParts(level: EarLevel): ProgrammePart[] {
  const intervals = (changes: Partial<ExerciseFilters>): ProgrammePart => ({
    category: 'intervals',
    filters: { ...EAR_BASE, direction: 'up', playMode: 'melodic', ...changes },
  })
  const triads = (changes: Partial<ExerciseFilters>): ProgrammePart => ({
    category: 'chords',
    filters: { ...EAR_BASE, keys: NO_ACCIDENTALS, chordSizes: ['triad'], degrees: [1, 4, 5], inversions: [0], ...changes },
  })
  const scales: ProgrammePart = { category: 'scales', filters: { ...EAR_BASE, keys: NO_ACCIDENTALS } }
  const notes = (earReference: boolean): ProgrammePart => ({ category: 'notes', filters: { ...EAR_BASE, clef: 'treble', earReference } })

  switch (level) {
    case 'intervalsWide':
      return [intervals({ intervals: WIDE_INTERVALS })]
    case 'intervalsMore':
      return [intervals({ intervals: MORE_INTERVALS })]
    case 'intervalsUp':
      return [intervals({ intervals: [...INTERVAL_NAMES] })]
    case 'notesReference':
      return [notes(true)]
    case 'intervalsUpDown':
      return [intervals({ intervals: [...INTERVAL_NAMES], direction: 'both' })]
    case 'triadsBroken':
      return [triads({ chordStyle: 'broken' })]
    case 'triadsTogether':
      return [triads({ chordStyle: 'together' })]
    case 'triadInversions':
      return [triads({ inversions: [0, 1, 2], chordStyle: 'togetherThenBroken' })]
    case 'scales':
      return [scales]
    case 'intervalsHarmonic':
      return [intervals({ intervals: [...INTERVAL_NAMES], playMode: 'harmonic' })]
    case 'degreeChords':
      return [triads({ degrees: [...DEGREES], chordStyle: 'together' })]
    case 'withoutHint':
      return [
        intervals({ intervals: [...INTERVAL_NAMES], direction: 'both', earHint: false }),
        triads({ inversions: [0, 1, 2], chordStyle: 'together', earHint: false }),
        { ...scales, filters: { ...scales.filters, earHint: false } },
        notes(true),
      ]
    case 'absolute':
      return [notes(false)]
  }
}
