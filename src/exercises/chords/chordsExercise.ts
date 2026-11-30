import {
  type ChordQuality,
  type Clef,
  type Inversion,
  type Key,
  type Pitch,
  type PitchClass,
  chordVoicing,
  chroma,
  isInRange,
  keyId,
  midiOf,
  parseKeyId,
  pitchClassId,
  pitchId,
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
import type { Exercise, Prompt, Solution, Task } from '../types'

/**
 * The tonic triad of each selected key (D major key → D major chord) in root
 * position or an inversion. On the staff the exact keys count; by name any octave
 * counts, but the voicing must be close and start with the right bass note.
 */
export type ChordTask = Task & {
  category: 'chords'
  root: PitchClass
  quality: ChordQuality
  inversion: Inversion
  keyId: string
} & ({ kind: 'name' } | { kind: 'staff'; voicing: Pitch[]; clef: Clef })

const LOWEST_ROOT_OCTAVE = 0
const HIGHEST_ROOT_OCTAVE = 7

export const chordsExercise: Exercise<ChordTask> = {
  category: 'chords',
  defaultFilters: BASE_FILTERS,

  generate(filters: ExerciseFilters): ChordTask[] {
    const tasks: ChordTask[] = []
    for (const key of selectedKeys(filters.keys, filters.modes)) {
      for (const inversion of filters.inversions) {
        const base = {
          category: 'chords' as const,
          root: key.tonic,
          quality: key.mode,
          inversion,
          keyId: keyId(key),
        }
        const baseId = `chord:${pitchClassId(key.tonic)}:${key.mode}:inv${inversion}`
        if (includesNamePrompts(filters.prompt)) tasks.push({ ...base, id: baseId, kind: 'name' })
        if (!includesStaffPrompts(filters.prompt)) continue
        for (const clef of selectedClefs(filters.clef)) {
          for (const voicing of voicingsInRange(key, inversion, clef, filters)) {
            tasks.push({ ...base, id: `${baseId}:${pitchId(voicing[0])}:${clef}`, kind: 'staff', voicing, clef })
          }
        }
      }
    }
    return tasks
  },

  present(task): Prompt {
    if (task.kind === 'staff') return { kind: 'staff', clef: task.clef, key: parseKeyId(task.keyId), chords: [task.voicing] }
    return { kind: 'chordName', root: task.root, quality: task.quality, inversion: task.inversion }
  },

  createEvaluator(task) {
    const voicing = task.kind === 'staff' ? task.voicing : nameVoicing(task)
    const lowest = task.kind === 'staff' ? exactKey(midiOf(voicing[0])) : anyOctaveOf(chroma(voicing[0]))
    return chordEvaluator(voicingShape(voicing), lowest)
  },

  solution(task): Solution {
    const voicing = task.kind === 'staff' ? task.voicing : nameVoicing(task)
    return {
      label: { kind: 'chord', root: task.root, quality: task.quality, inversion: task.inversion },
      chords: [voicing],
      clef: task.kind === 'staff' ? task.clef : undefined,
      key: parseKeyId(task.keyId),
    }
  },
}

function voicingsInRange(key: Key, inversion: Inversion, clef: Clef, filters: ExerciseFilters): Pitch[][] {
  const result: Pitch[][] = []
  for (let octave = LOWEST_ROOT_OCTAVE; octave <= HIGHEST_ROOT_OCTAVE; octave++) {
    const voicing = chordVoicing({ ...key.tonic, octave }, key.mode, inversion)
    const onPiano = voicing.every((p) => midiOf(p) >= 21 && midiOf(p) <= 108)
    if (onPiano && voicing.every((p) => isInRange(p, clef, filters.range))) result.push(voicing)
  }
  return result
}

/** Voicing used for name prompts: any octave is fine, this one is shown as the solution. */
function nameVoicing(task: ChordTask): Pitch[] {
  return chordVoicing({ ...task.root, octave: 4 }, task.quality, task.inversion)
}

