import {
  type Clef,
  C_MAJOR,
  type Pitch,
  type PitchClass,
  chroma,
  isInRange,
  keyId,
  midiOf,
  mod,
  parseKeyId,
  pitchClassId,
  pitchForMidi,
  pitchId,
  scalePitchClasses,
  scalePitchesOnPiano,
} from '@/theory'
import {
  type ExerciseFilters,
  BASE_FILTERS,
  includesNamePrompts,
  includesStaffPrompts,
  selectedClefs,
  selectedKeys,
} from '../filters'
import { type Evaluator, type Exercise, type Prompt, type Solution, type Task, pickRandom } from '../types'

/**
 * A single note, either on the staff (only that exact key counts) or as a name
 * (any octave counts). The key signature is not part of the identity: F♯4 in the
 * treble clef is the same reading task in G major and in D major.
 */
export type NoteTask = Task & { category: 'notes'; keyIds: string[] } & (
    | { kind: 'staff'; pitch: Pitch; clef: Clef }
    | { kind: 'name'; pitchClass: PitchClass }
  )

export const notesExercise: Exercise<NoteTask> = {
  category: 'notes',

  defaultFilters: BASE_FILTERS,

  generate(filters: ExerciseFilters): NoteTask[] {
    const tasks = new Map<string, NoteTask>()
    for (const key of selectedKeys(filters.keys)) {
      const scale = scalePitchClasses(key)
      if (includesStaffPrompts(filters.prompt)) {
        for (const clef of selectedClefs(filters.clef)) {
          for (const pitch of scalePitchesOnPiano(scale)) {
            if (!isInRange(pitch, clef, filters.range)) continue
            const id = `note:${pitchId(pitch)}:${clef}`
            addTask(tasks, keyId(key), { id, category: 'notes', kind: 'staff', pitch, clef, keyIds: [] })
          }
        }
      }
      if (includesNamePrompts(filters.prompt)) {
        for (const pitchClass of scale) {
          const id = `note:${pitchClassId(pitchClass)}`
          addTask(tasks, keyId(key), { id, category: 'notes', kind: 'name', pitchClass, keyIds: [] })
        }
      }
    }
    return [...tasks.values()]
  },

  present(task, random): Prompt {
    if (task.kind === 'name') return { kind: 'noteName', pitchClass: task.pitchClass }
    return { kind: 'staff', clef: task.clef, key: parseKeyId(pickRandom(task.keyIds, random)), chords: [[task.pitch]] }
  },

  createEvaluator(task): Evaluator {
    const matches =
      task.kind === 'staff'
        ? (midi: number) => midi === midiOf(task.pitch)
        : (midi: number) => mod(midi, 12) === chroma(task.pitchClass)
    return {
      handle(input) {
        if (input.type !== 'on') return 'pending'
        return matches(input.midi) ? 'success' : 'error'
      },
    }
  },

  solution(task, prompt): Solution {
    if (task.kind === 'staff') {
      const key = prompt.kind === 'staff' ? prompt.key : C_MAJOR
      return { label: { kind: 'note', pitch: task.pitch, anyOctave: false }, chords: [[task.pitch]], clef: task.clef, key }
    }
    // Any octave is accepted; show the one around middle C.
    const pitch = pitchForMidi(60 + chroma(task.pitchClass), task.pitchClass)
    return { label: { kind: 'note', pitch, anyOctave: true }, chords: [[pitch]], key: C_MAJOR }
  },
}

function addTask(tasks: Map<string, NoteTask>, key: string, task: NoteTask) {
  const existing = tasks.get(task.id) ?? task
  if (!existing.keyIds.includes(key)) existing.keyIds.push(key)
  tasks.set(task.id, existing)
}

/** Spelling helper for the reference view: the scale notes of a key across the whole piano. */
export function keyNotesOnPiano(keyIdValue: string): Pitch[] {
  return scalePitchesOnPiano(scalePitchClasses(parseKeyId(keyIdValue)))
}
