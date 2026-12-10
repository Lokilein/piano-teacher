import {
  type ChordStyle,
  type ChordQuality,
  type DegreeChordKind,
  type Clef,
  type Degree,
  type Inversion,
  type Pitch,
  type PitchClass,
  C_MAJOR,
  CHORD_QUALITIES,
  DEGREES,
  INVERSIONS,
  chordVoicing,
  clefFor,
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
import { type ChordFunction, type Exercise, type Prompt, type Solution, type Task, EAR_PREFIX, pickRandom } from '../types'
import { listenHint, listenPrompt, listenedSteps } from '../listening'
import { distinct } from '../naming'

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
    /** Naming: `staff` holds the voicings to show the chord in its key, then its degree is named. */
    | { kind: 'degree'; keyId: string; degree: Degree; chordKind: DegreeChordKind; staff: { voicing: Pitch[]; clef: Clef }[] }
    /** Ear training: one of the voicings is played; `exact` = only these keys count. */
    | { kind: 'ear'; voicings: Pitch[][]; exact: boolean; hint: boolean; style: ChordStyle }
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
    const ear = filters.prompt === 'ear'
    // By ear the chord is heard, not named: no degree tasks then.
    const byName = ear || filters.degreePrompts !== 'only'

    for (const key of selectedKeys(filters.keys, filters.modes)) {
      const fn = (degree: Degree) => ({ keyId: keyId(key), degree })
      for (const chordKind of filters.chordSizes.flatMap(degreeChordKinds)) {
        for (const degree of filters.degrees) {
          const chord = diatonicChord(key, degree, chordKind)
          if (!chord) continue
          const { root, quality } = chord
          for (const inversion of filters.inversions.filter((i) => inversionsOf(quality).includes(i))) {
            const base = { category: 'chords' as const, root, quality, inversion, functions: [] }
            if (!ear && filters.degreePrompts !== 'off') {
              const id = `chord:${keyId(key)}:deg${degree}:${chordKind}:inv${inversion}`
              const staff = filters.answer === 'name' ? staffVoicings(root, quality, inversion, filters) : []
              add({ ...base, id, kind: 'degree', keyId: keyId(key), degree, chordKind, staff }, fn(degree))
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
      if (ear) {
        const inRange = selectedClefs(filters.clef).flatMap((clef) => voicingsInRange(root, quality, inversion, clef, filters))
        const voicings = inRange.length > 0 ? inRange : [chordVoicing({ ...root, octave: 4 }, quality, inversion)]
        const exact = filters.earOctave === 'exact'
        add({ ...base, id: EAR_PREFIX + baseId, kind: 'ear', voicings, exact, hint: filters.earHint, style: filters.chordStyle }, fn)
        return
      }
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
        // Naming: the chord is shown in its key, and its degree is asked.
        if (task.staff.length > 0) {
          const { voicing, clef } = pickRandom(task.staff, random)
          return { kind: 'staff', clef, key: parseKeyId(task.keyId), chords: [voicing] }
        }
        return { kind: 'chordDegree', key: parseKeyId(task.keyId), degree: task.degree, chordKind: task.chordKind, inversion: task.inversion }
      case 'name':
        return { kind: 'chordName', root: task.root, quality: task.quality, inversion: task.inversion }
      case 'ear': {
        const voicing = pickRandom(task.voicings, random)
        const key = task.functions.length > 0 ? parseKeyId(pickRandom(task.functions, random).keyId) : C_MAJOR
        return listenPrompt('chords', [voicing], key, listenHint(task.hint, 'lowest', voicing[0]), task.style)
      }
    }
  },

  createEvaluator(task, prompt) {
    const voicing = shownVoicing(task, prompt)
    const exact = task.kind === 'staff' || (task.kind === 'ear' && task.exact)
    const lowest = exact ? exactKey(midiOf(voicing[0])) : anyOctaveOf(chroma(voicing[0]))
    return chordEvaluator(voicingShape(voicing), lowest)
  },

  solution(task, prompt): Solution {
    const voicing = shownVoicing(task, prompt)
    // Lowest degree first, major before minor: "Stufe I in C-Dur · IV in G-Dur · III in a-Moll".
    const functions: ChordFunction[] = task.functions
      .map((f) => ({ key: parseKeyId(f.keyId), degree: f.degree }))
      .sort((a, b) => a.degree - b.degree || (a.key.mode === b.key.mode ? 0 : a.key.mode === 'major' ? -1 : 1))
    return {
      label: { kind: 'chord', root: task.root, quality: task.quality, inversion: task.inversion, functions },
      chords: [voicing],
      clef: prompt.kind === 'staff' ? prompt.clef : undefined,
      key: prompt.kind === 'staff' || prompt.kind === 'chordDegree' || prompt.kind === 'listen' ? prompt.key : (functions[0]?.key ?? C_MAJOR),
    }
  },

  question(task, prompt) {
    const inversions = task.naming?.inversions ?? [...INVERSIONS]
    if (task.kind === 'degree') {
      const degrees = task.naming?.degrees ?? [...DEGREES]
      return { kind: 'degree', key: parseKeyId(task.keyId), expected: { degree: task.degree, inversion: task.inversion }, degrees, inversions }
    }
    return {
      kind: 'chord',
      expected: { root: { letter: task.root.letter, accidental: task.root.accidental }, quality: task.quality, inversion: task.inversion },
      qualities: task.naming?.qualities ?? [...CHORD_QUALITIES],
      inversions,
      // A heard chord has no spelling.
      enharmonic: prompt.kind === 'listen',
    }
  },

  /** The notes from the lowest up: the inversion decides which comes first. By ear: the notes heard. */
  spellQuestion(task, prompt) {
    const expected = shownVoicing(task, prompt).map(({ letter, accidental }) => ({ letter, accidental }))
    if (task.kind !== 'ear') return { kind: 'spell', target: 'chord', expected, knownLength: true }
    return { kind: 'spell', target: 'chord', expected, knownLength: true, heard: true, enharmonic: !task.hint }
  },

  answerOptions(tasks) {
    const named = tasks.filter((t) => t.kind !== 'degree')
    return {
      qualities: distinct(named.map((t) => t.quality), CHORD_QUALITIES),
      inversions: distinct(tasks.map((t) => t.inversion), INVERSIONS),
      degrees: distinct(tasks.flatMap((t) => (t.kind === 'degree' ? [t.degree] : [])), DEGREES),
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

/** Naming a degree: the chord in the range of the chosen clefs, or around middle C. */
function staffVoicings(root: PitchClass, quality: ChordQuality, inversion: Inversion, filters: ExerciseFilters) {
  const inRange = selectedClefs(filters.clef).flatMap((clef) =>
    voicingsInRange(root, quality, inversion, clef, filters).map((voicing) => ({ voicing, clef })),
  )
  if (inRange.length > 0) return inRange
  const voicing = chordVoicing({ ...root, octave: 4 }, quality, inversion)
  return [{ voicing, clef: clefFor(voicing) }]
}

/** The voicing of this presentation: written, heard, or the one shown for a name. */
function shownVoicing(task: ChordTask, prompt: Prompt): Pitch[] {
  if (prompt.kind === 'staff') return prompt.chords[0]
  if (task.kind === 'ear') return listenedSteps(prompt)[0]
  return nameVoicing(task)
}

/** Voicing used for name prompts: any octave is fine, this one is shown as the solution. */
function nameVoicing(task: ChordTask): Pitch[] {
  return chordVoicing({ ...task.root, octave: 4 }, task.quality, task.inversion)
}
