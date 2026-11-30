import {
  type Clef,
  type Direction,
  type IntervalName,
  type Pitch,
  type PitchClass,
  HIGHEST_PIANO_KEY,
  LOWEST_PIANO_KEY,
  chroma,
  intervalSemitones,
  isInRange,
  keyId,
  midiOf,
  mod,
  parseKeyId,
  pitchClassId,
  pitchId,
  samePitchClass,
  scalePitchClasses,
  scalePitchesOnPiano,
  transpose,
} from '@/theory'
import {
  type ExerciseFilters,
  type PlayMode,
  BASE_FILTERS,
  includesNamePrompts,
  includesStaffPrompts,
  selectedClefs,
  selectedDirections,
  selectedKeys,
} from '../filters'
import { type ReferenceRule, anyOctaveOf, exactKey, chordEvaluator, sequenceEvaluator } from '../evaluators'
import { type Evaluator, type Exercise, type Prompt, type Solution, type Task, pickRandom } from '../types'

/**
 * Start note + interval + direction. Melodic: start note first, then the second.
 * Harmonic: both together. Start notes are the scale notes of the selected keys.
 */
export type IntervalTask = Task & {
  category: 'intervals'
  interval: IntervalName
  direction: Direction
  playMode: PlayMode
  keyIds: string[]
} & ({ kind: 'name'; start: PitchClass } | { kind: 'staff'; start: Pitch; target: Pitch; clef: Clef })

export const intervalsExercise: Exercise<IntervalTask> = {
  category: 'intervals',
  defaultFilters: BASE_FILTERS,

  generate(filters: ExerciseFilters): IntervalTask[] {
    const tasks = new Map<string, IntervalTask>()
    const add = (key: string, task: IntervalTask) => {
      const existing = tasks.get(task.id) ?? task
      if (!existing.keyIds.includes(key)) existing.keyIds.push(key)
      tasks.set(task.id, existing)
    }
    const mode = filters.playMode === 'melodic' ? 'mel' : 'harm'

    for (const key of selectedKeys(filters.keys)) {
      const scale = scalePitchClasses(key)
      const belongsToKey = (p: Pitch) => scale.some((pc) => samePitchClass(pc, p))
      for (const interval of filters.intervals) {
        for (const direction of selectedDirections(filters.direction)) {
          const base = { category: 'intervals' as const, interval, direction, playMode: filters.playMode, keyIds: [] }
          const targetOf = (start: Pitch) => {
            const target = transpose(start, interval, direction)
            return target && (!filters.diatonicOnly || belongsToKey(target)) ? target : null
          }

          if (includesNamePrompts(filters.prompt)) {
            for (const start of scale) {
              if (!targetOf({ ...start, octave: 4 })) continue
              const id = `interval:${interval}:${direction}:${pitchClassId(start)}:${mode}`
              add(keyId(key), { ...base, id, kind: 'name', start })
            }
          }

          if (includesStaffPrompts(filters.prompt)) {
            for (const clef of selectedClefs(filters.clef)) {
              for (const start of scalePitchesOnPiano(scale)) {
                const target = targetOf(start)
                if (!target || !onPiano(target)) continue
                if (!isInRange(start, clef, filters.range) || !isInRange(target, clef, filters.range)) continue
                const id = `interval:${interval}:${direction}:${pitchId(start)}:${clef}:${mode}`
                add(keyId(key), { ...base, id, kind: 'staff', start, target, clef })
              }
            }
          }
        }
      }
    }
    return [...tasks.values()]
  },

  present(task, random): Prompt {
    if (task.kind === 'name') {
      return { kind: 'intervalName', interval: task.interval, direction: task.direction, start: task.start }
    }
    const [low, high] = ordered(task.start, task.target)
    const chords = task.playMode === 'melodic' ? [[task.start], [task.target]] : [[low, high]]
    return { kind: 'staff', clef: task.clef, key: parseKeyId(pickRandom(task.keyIds, random)), chords }
  },

  createEvaluator(task): Evaluator {
    const semitones = intervalSemitones(task.interval)
    const signed = task.direction === 'up' ? semitones : -semitones
    if (task.playMode === 'melodic') {
      const isStart: ReferenceRule = task.kind === 'staff' ? exactKey(midiOf(task.start)) : anyOctaveOf(chroma(task.start))
      return sequenceEvaluator([0, signed], isStart)
    }
    // Harmonic: described from the lower note, which is the target when going down.
    const lowest: ReferenceRule =
      task.kind === 'staff'
        ? exactKey(Math.min(midiOf(task.start), midiOf(task.target)))
        : anyOctaveOf(mod(chroma(task.start) + (task.direction === 'up' ? 0 : -semitones), 12))
    return chordEvaluator([0, semitones], lowest)
  },

  solution(task, prompt): Solution {
    const start = task.kind === 'staff' ? task.start : { ...task.start, octave: 4 }
    const target = task.kind === 'staff' ? task.target : transpose(start, task.interval, task.direction)!
    const [low, high] = ordered(start, target)
    return {
      label: { kind: 'interval', interval: task.interval, direction: task.direction },
      chords: task.playMode === 'melodic' ? [[start], [target]] : [[low, high]],
      clef: task.kind === 'staff' ? task.clef : undefined,
      key: prompt.kind === 'staff' ? prompt.key : parseKeyId(task.keyIds[0]),
    }
  },
}

function ordered(a: Pitch, b: Pitch): [Pitch, Pitch] {
  return midiOf(a) <= midiOf(b) ? [a, b] : [b, a]
}

function onPiano(p: Pitch): boolean {
  return midiOf(p) >= LOWEST_PIANO_KEY && midiOf(p) <= HIGHEST_PIANO_KEY
}
