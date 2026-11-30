import { describe, expect, it } from 'vitest'
import { pitchId } from '@/theory'
import { type ExerciseFilters, type NoteInput, BASE_FILTERS, solutionKeys } from '../index'
import { type NoteTask, notesExercise } from './notesExercise'

// Explicit base so the tests do not change when the user-facing defaults change.
const BASE: ExerciseFilters = {
  ...BASE_FILTERS,
  keys: { kind: 'maxAccidentals', max: 0 },
  clef: 'treble',
  range: { kind: 'ledger', ledgerLines: 1 },
  prompt: 'staff',
  selection: 'random',
}
const filters = (changes: Partial<ExerciseFilters>): ExerciseFilters => ({ ...BASE, ...changes })
const press = (midi: number): NoteInput => ({ type: 'on', midi, time: 0, held: new Set([midi]) })
const release = (midi: number): NoteInput => ({ type: 'off', midi, time: 0, held: new Set() })
const ids = (tasks: NoteTask[]) => tasks.map((t) => t.id)

describe('notes exercise – generation', () => {
  it('defaults to up to 2 accidentals, both clefs, both prompt kinds, 2 ledger lines, random', () => {
    expect(notesExercise.defaultFilters).toMatchObject({
      keys: { kind: 'maxAccidentals', max: 2 },
      clef: 'both',
      range: { kind: 'ledger', ledgerLines: 2 },
      prompt: 'both',
      selection: 'random',
    })
  })

  it('generates the white keys of the treble staff for C major without ledger lines', () => {
    const tasks = notesExercise.generate(
      filters({ keys: { kind: 'single', keyId: 'C:major' }, range: { kind: 'ledger', ledgerLines: 0 } }),
    )
    expect(ids(tasks)).toEqual([
      'note:D4:treble', 'note:E4:treble', 'note:F4:treble', 'note:G4:treble', 'note:A4:treble',
      'note:B4:treble', 'note:C5:treble', 'note:D5:treble', 'note:E5:treble', 'note:F5:treble', 'note:G5:treble',
    ])
  })

  it('spells notes according to the key', () => {
    const tasks = notesExercise.generate(filters({ keys: { kind: 'single', keyId: 'Gb:major' } }))
    const staffPitches = tasks.flatMap((t) => (t.kind === 'staff' ? [pitchId(t.pitch)] : []))
    expect(staffPitches).toContain('Cb5')
    expect(staffPitches).not.toContain('B4')
  })

  it('merges identical notes from different keys and remembers the keys', () => {
    const tasks = notesExercise.generate(filters({ keys: { kind: 'maxAccidentals', max: 1 } }))
    const fSharp = tasks.find((t) => t.id === 'note:F#4:treble')!
    expect(fSharp.keyIds.sort()).toEqual(['E:minor', 'G:major'])
    expect(new Set(ids(tasks)).size).toBe(tasks.length)
  })

  it('generates both clefs and name prompts on request', () => {
    const tasks = notesExercise.generate(filters({ clef: 'both', prompt: 'both' }))
    expect(ids(tasks)).toContain('note:C4:treble')
    expect(ids(tasks)).toContain('note:C4:bass')
    expect(ids(tasks)).toContain('note:C')
  })

  it('presents a staff note in one of its keys', () => {
    const tasks = notesExercise.generate(filters({ keys: { kind: 'maxAccidentals', max: 1 } }))
    const task = tasks.find((t) => t.id === 'note:F#4:treble')!
    const prompt = notesExercise.present(task, () => 0)
    expect(prompt.kind).toBe('staff')
  })
})

describe('notes exercise – evaluation', () => {
  const [staffTask] = notesExercise.generate(filters({ keys: { kind: 'single', keyId: 'C:major' } })).filter((t) => t.id === 'note:C4:treble')
  const [nameTask] = notesExercise.generate(filters({ prompt: 'name' })).filter((t) => t.id === 'note:C')

  it('accepts only the exact key for staff notes', () => {
    const evaluator = notesExercise.createEvaluator(staffTask, notesExercise.present(staffTask, Math.random))
    expect(evaluator.handle(press(72))).toBe('error')
    expect(evaluator.handle(release(72))).toBe('pending')
    expect(evaluator.handle(press(60))).toBe('success')
  })

  it('accepts any octave for note names', () => {
    const evaluator = notesExercise.createEvaluator(nameTask, notesExercise.present(nameTask, Math.random))
    expect(evaluator.handle(press(61))).toBe('error')
    expect(evaluator.handle(press(36))).toBe('success')
  })

  it('shows the solution keys', () => {
    const staffSolution = notesExercise.solution(staffTask, notesExercise.present(staffTask, Math.random))
    expect(solutionKeys(staffSolution)).toEqual([60])
    expect(staffSolution).toMatchObject({ clef: 'treble', label: { kind: 'note', anyOctave: false } })
    const nameSolution = notesExercise.solution(nameTask, notesExercise.present(nameTask, Math.random))
    expect(solutionKeys(nameSolution)).toEqual([60])
    expect(nameSolution.label).toMatchObject({ kind: 'note', anyOctave: true })
  })
})
