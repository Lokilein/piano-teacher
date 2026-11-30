import {
  type Clef,
  type Pitch,
  type PitchClass,
  HIGHEST_PIANO_KEY,
  LOWEST_PIANO_KEY,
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
} from '@/theory'
import {
  type ExerciseFilters,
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

  defaultFilters: {
    keys: { kind: 'maxAccidentals', max: 2 },
    clef: 'both',
    range: { kind: 'ledger', ledgerLines: 2 },
    prompt: 'both',
    selection: 'random',
  },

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
    return { kind: 'staff', clef: task.clef, key: parseKeyId(pickRandom(task.keyIds, random)), pitches: [task.pitch] }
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

  solution(task): Solution {
    if (task.kind === 'staff') return { midi: [midiOf(task.pitch)], pitches: [task.pitch] }
    // Any octave is accepted; show the one around middle C.
    return { midi: [60 + chroma(task.pitchClass)], pitches: [task.pitchClass] }
  },
}

function addTask(tasks: Map<string, NoteTask>, key: string, task: NoteTask) {
  const existing = tasks.get(task.id) ?? task
  if (!existing.keyIds.includes(key)) existing.keyIds.push(key)
  tasks.set(task.id, existing)
}

function scalePitchesOnPiano(scale: PitchClass[]): Pitch[] {
  const pitches: Pitch[] = []
  for (let midi = LOWEST_PIANO_KEY; midi <= HIGHEST_PIANO_KEY; midi++) {
    const pc = scale.find((p) => chroma(p) === mod(midi, 12))
    if (pc) pitches.push(pitchForMidi(midi, pc))
  }
  return pitches
}

/** Spelling helper for the reference view: the scale notes of a key across the whole piano. */
export function keyNotesOnPiano(keyIdValue: string): Pitch[] {
  return scalePitchesOnPiano(scalePitchClasses(parseKeyId(keyIdValue)))
}
