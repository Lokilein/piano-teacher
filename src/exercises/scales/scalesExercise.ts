import {
  type Clef,
  type Key,
  type Pitch,
  chroma,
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
import { type Exercise, type Prompt, type Solution, type Task, pickRandom } from '../types'

/**
 * One octave upwards, starting in any octave. The scale can be asked by name or
 * by key signature; both show the same task, so the ID does not contain the prompt kind.
 */
export type ScaleTask = Task & {
  category: 'scales'
  key: Key
  promptKinds: ('name' | 'signature')[]
  clefs: Clef[]
}

export const scalesExercise: Exercise<ScaleTask> = {
  category: 'scales',
  defaultFilters: BASE_FILTERS,

  generate(filters: ExerciseFilters): ScaleTask[] {
    const promptKinds: ScaleTask['promptKinds'] = []
    if (includesNamePrompts(filters.prompt)) promptKinds.push('name')
    if (includesStaffPrompts(filters.prompt)) promptKinds.push('signature')
    return selectedKeys(filters.keys, filters.modes).map((key) => ({
      id: `scale:${pitchClassId(key.tonic)}:${key.mode}`,
      category: 'scales',
      key,
      promptKinds,
      clefs: selectedClefs(filters.clef),
    }))
  },

  present(task, random): Prompt {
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
      chords: scaleInOctave(task.key, 4).map((p) => [p]),
      clef: prompt.kind === 'keySignature' ? prompt.clef : undefined,
      key: task.key,
    }
  },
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
