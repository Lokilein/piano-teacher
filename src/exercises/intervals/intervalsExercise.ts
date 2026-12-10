import {
  type Clef,
  type Direction,
  type IntervalName,
  type Pitch,
  type PitchClass,
  HIGHEST_PIANO_KEY,
  INTERVAL_NAMES,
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
import { type Evaluator, type Exercise, type Prompt, type Solution, type Task, EAR_PREFIX, pickRandom } from '../types'
import { listenHint, listenPrompt, listenedSteps } from '../listening'
import { distinct } from '../naming'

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
} & (
    | { kind: 'name'; start: PitchClass }
    | { kind: 'staff'; start: Pitch; target: Pitch; clef: Clef }
    /** Ear training: one of the start notes is played with its target. */
    | { kind: 'ear'; start: PitchClass; starts: Pitch[]; exact: boolean; hint: boolean }
  )

/** Ear training without a fitting start in the range: around middle C. */
const DEFAULT_EAR_OCTAVE = 4

export const intervalsExercise: Exercise<IntervalTask> = {
  category: 'intervals',
  defaultFilters: BASE_FILTERS,

  generate(filters: ExerciseFilters): IntervalTask[] {
    const tasks = new Map<string, IntervalTask>()
    const add = (key: string, task: IntervalTask) => {
      // A fresh list per task: the template object is shared by all start notes of a key.
      const existing = tasks.get(task.id) ?? { ...task, keyIds: [] }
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

          if (filters.prompt === 'ear') {
            for (const start of scale) {
              const inRange = selectedClefs(filters.clef).flatMap((clef) =>
                scalePitchesOnPiano([start]).filter((p) => {
                  const target = targetOf(p)
                  return target && onPiano(target) && isInRange(p, clef, filters.range) && isInRange(target, clef, filters.range)
                }),
              )
              const fallback = { ...start, octave: DEFAULT_EAR_OCTAVE }
              const starts = inRange.length > 0 ? inRange : targetOf(fallback) ? [fallback] : []
              if (starts.length === 0) continue
              const id = `${EAR_PREFIX}interval:${interval}:${direction}:${pitchClassId(start)}:${mode}`
              add(keyId(key), { ...base, id, kind: 'ear', start, starts, exact: filters.earOctave === 'exact', hint: filters.earHint })
            }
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
    if (task.kind === 'ear') {
      const start = pickRandom(task.starts, random)
      const steps = playedSteps(task, start, transpose(start, task.interval, task.direction)!)
      return listenPrompt('intervals', steps, parseKeyId(pickRandom(task.keyIds, random)), listenHint(task.hint, 'start', start))
    }
    if (task.kind === 'name') {
      return { kind: 'intervalName', interval: task.interval, direction: task.direction, start: task.start }
    }
    const [low, high] = ordered(task.start, task.target)
    const chords = task.playMode === 'melodic' ? [[task.start], [task.target]] : [[low, high]]
    return { kind: 'staff', clef: task.clef, key: parseKeyId(pickRandom(task.keyIds, random)), chords }
  },

  createEvaluator(task, prompt): Evaluator {
    const semitones = intervalSemitones(task.interval)
    const signed = task.direction === 'up' ? semitones : -semitones
    // The exact start key: written on the staff, or heard when the octave has to match.
    const startKey =
      task.kind === 'staff' ? midiOf(task.start) : task.kind === 'ear' && task.exact ? heardStartKey(task, prompt) : null
    if (task.playMode === 'melodic') {
      const isStart: ReferenceRule = startKey !== null ? exactKey(startKey) : anyOctaveOf(chroma(task.start))
      return sequenceEvaluator([0, signed], isStart)
    }
    // Harmonic: described from the lower note, which is the target when going down.
    const lowest: ReferenceRule =
      startKey !== null
        ? exactKey(Math.min(startKey, startKey + signed))
        : anyOctaveOf(mod(chroma(task.start) + (task.direction === 'up' ? 0 : -semitones), 12))
    return chordEvaluator([0, semitones], lowest)
  },

  solution(task, prompt): Solution {
    const start = task.kind === 'staff' ? task.start : { ...task.start, octave: 4 }
    const target = task.kind === 'staff' ? task.target : transpose(start, task.interval, task.direction)!
    return {
      label: { kind: 'interval', interval: task.interval, direction: task.direction },
      chords: task.kind === 'ear' ? listenedSteps(prompt) : playedSteps(task, start, target),
      clef: task.kind === 'staff' ? task.clef : undefined,
      key: prompt.kind === 'staff' || prompt.kind === 'listen' ? prompt.key : parseKeyId(task.keyIds[0]),
    }
  },

  question(task) {
    return { kind: 'interval', expected: task.interval, options: task.naming?.intervals ?? [...INTERVAL_NAMES] }
  },

  /** The note the interval leads to from the start note. By ear: both notes as heard (together: from below). */
  spellQuestion(task, prompt) {
    if (task.kind === 'ear') {
      const expected = listenedSteps(prompt).flat().map(({ letter, accidental }) => ({ letter, accidental }))
      return { kind: 'spell', target: 'interval', expected, knownLength: true, heard: true, enharmonic: !task.hint }
    }
    const { letter, accidental } = transpose({ ...task.start, octave: 4 }, task.interval, task.direction)!
    return { kind: 'spell', target: 'interval', expected: [{ letter, accidental }], knownLength: true }
  },

  answerOptions(tasks) {
    return { intervals: distinct(tasks.map((t) => t.interval), INTERVAL_NAMES) }
  },
}

/** Melodic: start, then target. Harmonic: both together, lower note first. */
function playedSteps(task: IntervalTask, start: Pitch, target: Pitch): Pitch[][] {
  return task.playMode === 'melodic' ? [[start], [target]] : [ordered(start, target)]
}

/** By position, not by name: in an octave both notes have the same name. */
function heardStartKey(task: IntervalTask, prompt: Prompt): number {
  const steps = listenedSteps(prompt)
  if (task.playMode === 'melodic') return midiOf(steps[0][0])
  const [low, high] = steps[0]
  return midiOf(task.direction === 'up' ? low : high)
}

function ordered(a: Pitch, b: Pitch): [Pitch, Pitch] {
  return midiOf(a) <= midiOf(b) ? [a, b] : [b, a]
}

function onPiano(p: Pitch): boolean {
  return midiOf(p) >= LOWEST_PIANO_KEY && midiOf(p) <= HIGHEST_PIANO_KEY
}
