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
  spellInKey,
} from '@/theory'
import {
  type ExerciseFilters,
  BASE_FILTERS,
  includesNamePrompts,
  includesStaffPrompts,
  selectedClefs,
  selectedKeys,
} from '../filters'
import { type Evaluator, type Exercise, type Prompt, type Solution, type Task, EAR_PREFIX, pickRandom } from '../types'
import { listenHint, listenPrompt, listenedSteps, referenceKeyBelow } from '../listening'

/**
 * A single note, either on the staff (only that exact key counts) or as a name
 * (any octave counts). The key signature is not part of the identity: F♯4 in the
 * treble clef is the same reading task in G major and in D major.
 */
export type NoteTask = Task & { category: 'notes'; keyIds: string[] } & (
    | { kind: 'staff'; pitch: Pitch; clef: Clef }
    | { kind: 'name'; pitchClass: PitchClass }
    /**
     * Ear training: one of `keys` is played. With "any octave" all keys of one pitch
     * class form one task, otherwise each key is a task of its own.
     */
    | { kind: 'ear'; keys: number[]; exact: boolean; reference: boolean }
  )

export const notesExercise: Exercise<NoteTask> = {
  category: 'notes',

  defaultFilters: BASE_FILTERS,

  generate(filters: ExerciseFilters): NoteTask[] {
    if (filters.prompt === 'ear') return generateEar(filters)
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
    if (task.kind === 'ear') {
      const key = parseKeyId(pickRandom(task.keyIds, random))
      const midi = pickRandom(task.keys, random)
      const reference = task.reference ? referenceKeyBelow(midi, key.tonic) : null
      const hint = listenHint(task.reference, 'reference', key.tonic)
      return listenPrompt('notes', [[spellInKey(midi, key)]], key, hint, 'together', reference)
    }
    if (task.kind === 'name') return { kind: 'noteName', pitchClass: task.pitchClass }
    return { kind: 'staff', clef: task.clef, key: parseKeyId(pickRandom(task.keyIds, random)), chords: [[task.pitch]] }
  },

  createEvaluator(task, prompt): Evaluator {
    const matches = keyMatcher(task, prompt)
    return {
      handle(input) {
        if (input.type !== 'on') return 'pending'
        return matches(input.midi) ? 'success' : 'error'
      },
    }
  },

  solution(task, prompt): Solution {
    if (task.kind === 'ear') {
      const pitch = listenedSteps(prompt)[0][0]
      return { label: { kind: 'note', pitch, anyOctave: !task.exact }, chords: [[pitch]], key: prompt.kind === 'listen' ? prompt.key : C_MAJOR }
    }
    if (task.kind === 'staff') {
      const key = prompt.kind === 'staff' ? prompt.key : C_MAJOR
      return { label: { kind: 'note', pitch: task.pitch, anyOctave: false }, chords: [[task.pitch]], clef: task.clef, key }
    }
    // Any octave is accepted; show the one around middle C.
    const pitch = pitchForMidi(60 + chroma(task.pitchClass), task.pitchClass)
    return { label: { kind: 'note', pitch, anyOctave: true }, chords: [[pitch]], key: C_MAJOR }
  },

  question(task, prompt) {
    // A heard note has no spelling, so by ear Fis and Ges are both right.
    if (task.kind === 'ear') return { kind: 'note', expected: pitchClassOf(listenedSteps(prompt)[0][0]), enharmonic: true }
    return { kind: 'note', expected: pitchClassOf(task.kind === 'staff' ? task.pitch : task.pitchClass), enharmonic: false }
  },
}

/** Only letter and accidental: the octave is not asked when naming. */
const pitchClassOf = (p: PitchClass): PitchClass => ({ letter: p.letter, accidental: p.accidental })

/** On the staff only the exact key counts, by name any octave; by ear as chosen. */
function keyMatcher(task: NoteTask, prompt: Prompt): (midi: number) => boolean {
  switch (task.kind) {
    case 'staff':
      return (midi) => midi === midiOf(task.pitch)
    case 'name':
      return (midi) => mod(midi, 12) === chroma(task.pitchClass)
    case 'ear': {
      const played = midiOf(listenedSteps(prompt)[0][0])
      return task.exact ? (midi) => midi === played : (midi) => mod(midi - played, 12) === 0
    }
  }
}

/**
 * Ear training: the keys of the selected keys' scales within the range. A sound has
 * no spelling, so the ID uses the spelling of C major (F♯4, not G♭4).
 */
function generateEar(filters: ExerciseFilters): NoteTask[] {
  const tasks = new Map<string, NoteTask & { kind: 'ear' }>()
  const exact = filters.earOctave === 'exact'
  for (const key of selectedKeys(filters.keys)) {
    for (const clef of selectedClefs(filters.clef)) {
      for (const pitch of scalePitchesOnPiano(scalePitchClasses(key))) {
        if (!isInRange(pitch, clef, filters.range)) continue
        const midi = midiOf(pitch)
        const neutral = spellInKey(midi, C_MAJOR)
        // With a reference tone the task is far easier, so it is a task of its own.
        const id = `${EAR_PREFIX}note:${exact ? pitchId(neutral) : pitchClassId(neutral)}${filters.earReference ? ':ref' : ''}`
        const task = tasks.get(id) ?? { id, category: 'notes', kind: 'ear', keys: [], exact, reference: filters.earReference, keyIds: [] }
        if (!task.keys.includes(midi)) task.keys.push(midi)
        if (!task.keyIds.includes(keyId(key))) task.keyIds.push(keyId(key))
        tasks.set(id, task)
      }
    }
  }
  return [...tasks.values()]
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
