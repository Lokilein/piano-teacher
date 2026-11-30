import {
  type ChordQuality,
  type DegreeChordKind,
  type Clef,
  type Degree,
  type Inversion,
  type Pitch,
  type PitchClass,
  C_MAJOR,
  chordVoicing,
  chroma,
  degreeChordKinds,
  diatonicChord,
  inversionsOf,
  isInRange,
  isWritable,
  keyId,
  midiOf,
  parseKeyId,
  pitchClassId,
  pitchId,
  scalePitchClasses,
  voicingShape,
} from '@/theory'
import {
  type ExerciseFilters,
  BASE_FILTERS,
  includesNamePrompts,
  includesStaffPrompts,
  selectedClefs,
  selectedKeys,
} from '../filters'
import { anyOctaveOf, chordEvaluator, exactKey } from '../evaluators'
import { type ChordFunction, type Exercise, type Prompt, type Solution, type Task, pickRandom } from '../types'

/**
 * The chords on the selected degrees of each selected key (by default only the
 * tonic triad: D major key → D major chord), in root position or an inversion.
 * On the staff the exact keys count; by name or degree any octave counts, but the
 * voicing must be close and start with the right bass note.
 */
export type ChordTask = Task & {
  category: 'chords'
  root: PitchClass
  quality: ChordQuality
  inversion: Inversion
  /** Degrees this chord has in the selected keys, shown on the result page. */
  functions: { keyId: string; degree: Degree }[]
} & (
    | { kind: 'name' }
    | { kind: 'staff'; voicing: Pitch[]; clef: Clef }
    | { kind: 'degree'; keyId: string; degree: Degree; chordKind: DegreeChordKind }
  )

const LOWEST_ROOT_OCTAVE = 0
const HIGHEST_ROOT_OCTAVE = 7

export const chordsExercise: Exercise<ChordTask> = {
  category: 'chords',
  defaultFilters: BASE_FILTERS,

  generate(filters: ExerciseFilters): ChordTask[] {
    // The same chord can belong to several keys (C major: I in C, IV in G …); it is one task.
    const tasks = new Map<string, ChordTask>()
    const add = (task: ChordTask, fn: { keyId: string; degree: Degree } | null) => {
      const existing = tasks.get(task.id) ?? { ...task, functions: [] }
      if (fn && !existing.functions.some((f) => f.keyId === fn.keyId)) existing.functions.push(fn)
      tasks.set(task.id, existing)
    }
    const byName = filters.degreePrompts !== 'only'

    for (const key of selectedKeys(filters.keys, filters.modes)) {
      const fn = (degree: Degree) => ({ keyId: keyId(key), degree })
      for (const chordKind of filters.chordSizes.flatMap(degreeChordKinds)) {
        for (const degree of filters.degrees) {
          const chord = diatonicChord(key, degree, chordKind)
          if (!chord) continue
          const { root, quality } = chord
          for (const inversion of filters.inversions.filter((i) => inversionsOf(quality).includes(i))) {
            const base = { category: 'chords' as const, root, quality, inversion, functions: [] }
            if (filters.degreePrompts !== 'off') {
              const id = `chord:${keyId(key)}:deg${degree}:${chordKind}:inv${inversion}`
              add({ ...base, id, kind: 'degree', keyId: keyId(key), degree, chordKind }, fn(degree))
            }
            if (byName) addNamed(root, quality, inversion, fn(degree))
          }
        }
      }
      // Augmented triads are no degree chord; they are built on the notes of the chosen degrees.
      if (filters.chordSizes.includes('augmented') && byName && filters.inversions.includes(0)) {
        for (const degree of filters.degrees) {
          const root = scalePitchClasses(key)[degree - 1]
          if (isWritable(root, 'augmented')) addNamed(root, 'augmented', 0, null)
        }
      }
    }
    return [...tasks.values()]

    function addNamed(root: PitchClass, quality: ChordQuality, inversion: Inversion, fn: { keyId: string; degree: Degree } | null) {
      const base = { category: 'chords' as const, root, quality, inversion, functions: [] }
      const baseId = `chord:${pitchClassId(root)}:${quality}:inv${inversion}`
      if (includesNamePrompts(filters.prompt)) add({ ...base, id: baseId, kind: 'name' }, fn)
      if (!includesStaffPrompts(filters.prompt)) return
      for (const clef of selectedClefs(filters.clef)) {
        for (const voicing of voicingsInRange(root, quality, inversion, clef, filters)) {
          add({ ...base, id: `${baseId}:${pitchId(voicing[0])}:${clef}`, kind: 'staff', voicing, clef }, fn)
        }
      }
    }
  },

  present(task, random): Prompt {
    switch (task.kind) {
      case 'staff':
        return { kind: 'staff', clef: task.clef, key: parseKeyId(pickRandom(task.functions, random).keyId), chords: [task.voicing] }
      case 'degree':
        return { kind: 'chordDegree', key: parseKeyId(task.keyId), degree: task.degree, chordKind: task.chordKind, inversion: task.inversion }
      case 'name':
        return { kind: 'chordName', root: task.root, quality: task.quality, inversion: task.inversion }
    }
  },

  createEvaluator(task) {
    const voicing = task.kind === 'staff' ? task.voicing : nameVoicing(task)
    const lowest = task.kind === 'staff' ? exactKey(midiOf(voicing[0])) : anyOctaveOf(chroma(voicing[0]))
    return chordEvaluator(voicingShape(voicing), lowest)
  },

  solution(task, prompt): Solution {
    const voicing = task.kind === 'staff' ? task.voicing : nameVoicing(task)
    // Lowest degree first, major before minor: "Stufe I in C-Dur · IV in G-Dur · III in a-Moll".
    const functions: ChordFunction[] = task.functions
      .map((f) => ({ key: parseKeyId(f.keyId), degree: f.degree }))
      .sort((a, b) => a.degree - b.degree || (a.key.mode === b.key.mode ? 0 : a.key.mode === 'major' ? -1 : 1))
    return {
      label: { kind: 'chord', root: task.root, quality: task.quality, inversion: task.inversion, functions },
      chords: [voicing],
      clef: task.kind === 'staff' ? task.clef : undefined,
      key: prompt.kind === 'staff' || prompt.kind === 'chordDegree' ? prompt.key : (functions[0]?.key ?? C_MAJOR),
    }
  },
}

function voicingsInRange(root: PitchClass, quality: ChordQuality, inversion: Inversion, clef: Clef, filters: ExerciseFilters): Pitch[][] {
  const result: Pitch[][] = []
  for (let octave = LOWEST_ROOT_OCTAVE; octave <= HIGHEST_ROOT_OCTAVE; octave++) {
    const voicing = chordVoicing({ ...root, octave }, quality, inversion)
    const onPiano = voicing.every((p) => midiOf(p) >= 21 && midiOf(p) <= 108)
    if (onPiano && voicing.every((p) => isInRange(p, clef, filters.range))) result.push(voicing)
  }
  return result
}

/** Voicing used for name prompts: any octave is fine, this one is shown as the solution. */
function nameVoicing(task: ChordTask): Pitch[] {
  return chordVoicing({ ...task.root, octave: 4 }, task.quality, task.inversion)
}
