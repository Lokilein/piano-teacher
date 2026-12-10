import {
  type Clef,
  type Key,
  type Pitch,
  type PitchClass,
  chroma,
  isInRange,
  letterIndex,
  midiOf,
  pitchClassId,
  scalePitchClasses,
} from '@/theory'
import {
  type ExerciseFilters,
  BASE_FILTERS,
  includesNamePrompts,
  includesStaffPrompts,
  selectedClefs,
  selectedKeys,
} from '../filters'
import { anyOctaveOf, sequenceEvaluator } from '../evaluators'
import { type Exercise, type Prompt, type Solution, type Task, EAR_PREFIX, pickRandom } from '../types'
import { listenHint, listenPrompt, listenedSteps } from '../listening'

/**
 * One octave upwards, starting in any octave. The scale can be asked by name or
 * by key signature; both show the same task, so the ID does not contain the prompt kind.
 */
export type ScaleTask = Task & {
  category: 'scales'
  key: Key
  promptKinds: ('name' | 'signature' | 'ear')[]
  clefs: Clef[]
  /** Ear training: octaves of the tonic in which the scale is played, and whether the tonic is shown. */
  octaves: number[]
  hint: boolean
  /** Tapping without the piano: the notes of the scale, or the accidentals of its key signature. */
  spell?: 'scale' | 'signature'
}

/** Without a range filter for scales, ear training plays them around middle C. */
const DEFAULT_EAR_OCTAVE = 4

export const scalesExercise: Exercise<ScaleTask> = {
  category: 'scales',
  defaultFilters: BASE_FILTERS,

  generate(filters: ExerciseFilters): ScaleTask[] {
    if (filters.prompt === 'ear') {
      return selectedKeys(filters.keys, filters.modes).map((key) => ({
        id: `${EAR_PREFIX}scale:${pitchClassId(key.tonic)}:${key.mode}`,
        category: 'scales',
        key,
        promptKinds: ['ear'],
        clefs: selectedClefs(filters.clef),
        octaves: earOctaves(key, filters),
        hint: filters.earHint,
      }))
    }
    if (filters.answer === 'spell') return generateSpelling(filters)
    const promptKinds: ScaleTask['promptKinds'] = []
    if (includesNamePrompts(filters.prompt)) promptKinds.push('name')
    if (includesStaffPrompts(filters.prompt)) promptKinds.push('signature')
    return selectedKeys(filters.keys, filters.modes).map((key) => ({
      id: `scale:${pitchClassId(key.tonic)}:${key.mode}`,
      category: 'scales',
      key,
      promptKinds,
      clefs: selectedClefs(filters.clef),
      octaves: [],
      hint: false,
    }))
  },

  present(task, random): Prompt {
    if (task.spell) return { kind: 'scaleName', key: task.key }
    if (task.promptKinds.includes('ear')) {
      const steps = scaleInOctave(task.key, pickRandom(task.octaves, random)).map((p) => [p])
      return listenPrompt('scales', steps, task.key, listenHint(task.hint, 'start', task.key.tonic))
    }
    return pickRandom(task.promptKinds, random) === 'name'
      ? { kind: 'scaleName', key: task.key }
      : { kind: 'keySignature', clef: pickRandom(task.clefs, random), key: task.key }
  },

  createEvaluator(task) {
    return sequenceEvaluator(scaleOffsets(task.key), anyOctaveOf(chroma(task.key.tonic)))
  },

  solution(task, prompt): Solution {
    return {
      label: { kind: 'scale', key: task.key },
      chords: prompt.kind === 'listen' ? listenedSteps(prompt) : scaleInOctave(task.key, 4).map((p) => [p]),
      clef: prompt.kind === 'keySignature' ? prompt.clef : undefined,
      key: task.key,
    }
  },

  /**
   * By its key signature (plus "Dur"/"Moll") the key's tonic is named; a heard
   * scale is named major or minor.
   */
  question(task) {
    if (task.promptKinds.includes('ear')) return { kind: 'mode', expected: task.key.mode }
    return { kind: 'key', expected: { letter: task.key.tonic.letter, accidental: task.key.tonic.accidental }, mode: task.key.mode }
  },

  spellQuestion(task) {
    if (task.promptKinds.includes('ear')) {
      // The seven notes upwards; the octave at the end is not tapped again.
      const notes = scalePitchClasses(task.key).map(({ letter, accidental }) => ({ letter, accidental }))
      return { kind: 'spell', target: 'scale', expected: notes, knownLength: true, heard: true, enharmonic: !task.hint }
    }
    if (task.spell === 'signature') return { kind: 'spell', target: 'signature', expected: signatureAccidentals(task.key), knownLength: false }
    const notes = scalePitchClasses(task.key).map(({ letter, accidental }) => ({ letter, accidental }))
    return { kind: 'spell', target: 'scale', expected: notes, knownLength: true }
  },
}

/** "staff" asks the key signature, "name" the notes of the scale, "both" both, as separate tasks. */
function generateSpelling(filters: ExerciseFilters): ScaleTask[] {
  const targets: ('scale' | 'signature')[] = []
  if (includesNamePrompts(filters.prompt)) targets.push('scale')
  if (includesStaffPrompts(filters.prompt)) targets.push('signature')
  return selectedKeys(filters.keys, filters.modes).flatMap((key) =>
    targets.map((spell) => ({
      id: `scale:${pitchClassId(key.tonic)}:${key.mode}${spell === 'signature' ? ':sig' : ''}`,
      category: 'scales' as const,
      key,
      promptKinds: ['name' as const],
      clefs: [],
      octaves: [],
      hint: false,
      spell,
    })),
  )
}

const SHARP_ORDER = ['F', 'C', 'G', 'D', 'A', 'E', 'B']

/** The accidentals of a key signature in their written order: F♯ C♯ G♯ …, or B♭ E♭ A♭ … */
export function signatureAccidentals(key: Key): PitchClass[] {
  const altered = scalePitchClasses(key).filter((pc) => pc.accidental !== 0)
  const order = altered.some((pc) => pc.accidental < 0) ? [...SHARP_ORDER].reverse() : SHARP_ORDER
  return altered
    .map(({ letter, accidental }) => ({ letter, accidental }))
    .sort((a, b) => order.indexOf(a.letter) - order.indexOf(b.letter))
}

/** Octaves in which the whole scale fits the range of a selected clef. */
function earOctaves(key: Key, filters: ExerciseFilters): number[] {
  const fitting = [1, 2, 3, 4, 5, 6].filter((octave) =>
    selectedClefs(filters.clef).some((clef) => scaleInOctave(key, octave).every((p) => isInRange(p, clef, filters.range))),
  )
  return fitting.length > 0 ? fitting : [DEFAULT_EAR_OCTAVE]
}

/** Semitone distances of the 8 notes from the tonic, e.g. major: 0 2 4 5 7 9 11 12. */
export function scaleOffsets(key: Key): number[] {
  const pitches = scaleInOctave(key, 4)
  return pitches.map((p) => midiOf(p) - midiOf(pitches[0]))
}

/** The 8 spelled notes upwards from the tonic in the given octave. */
export function scaleInOctave(key: Key, octave: number): Pitch[] {
  const scale = scalePitchClasses(key)
  let current = octave
  return [...scale, scale[0]].map((pc, i, all) => {
    if (i > 0 && letterIndex(pc.letter) <= letterIndex(all[i - 1].letter)) current++
    return { ...pc, octave: current }
  })
}
