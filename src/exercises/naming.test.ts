import { describe, expect, it } from 'vitest'
import { parsePitchClass } from '@/theory'
import { type ExerciseFilters, type Task, BASE_FILTERS, exerciseFor, parseTaskId, tasksFor } from './index'
import { isCorrectAnswer, isNamingTaskId, namingTaskId } from './naming'

const naming = (changes: Partial<ExerciseFilters>): ExerciseFilters => ({ ...BASE_FILTERS, answer: 'name', ...changes })
const only = (keyId: string) => ({ kind: 'single', keyId }) as const
const fixed = () => 0
const pc = parsePitchClass

/** The question of a task as it is presented. */
function ask(task: Task) {
  const exercise = exerciseFor(task.category)
  const prompt = exercise.present(task, fixed)
  return { prompt, question: exercise.question(task, prompt) }
}

describe('naming task IDs', () => {
  it('keeps named tasks apart from played ones', () => {
    expect(namingTaskId('chord:C:major:inv0')).toBe('name:chord:C:major:inv0')
    expect(namingTaskId('ear:interval:M3:up:C:mel')).toBe('ear:name:interval:M3:up:C:mel')
    expect(isNamingTaskId('ear:name:note:C:ref')).toBe(true)
    expect(isNamingTaskId('ear:note:C:ref')).toBe(false)
  })

  it('reads named tasks back', () => {
    expect(parseTaskId('name:note:F#4:treble')).toMatchObject({ category: 'notes', named: true, clef: 'treble' })
    expect(parseTaskId('ear:name:chord:C:major:inv1')).toMatchObject({ category: 'chords', named: true, ear: true, inversion: 1 })
  })
})

describe('notes', () => {
  it('shows notes on the staff, never only their name', () => {
    const tasks = tasksFor('notes', naming({ keys: only('G:major'), prompt: 'both', clef: 'treble', range: { kind: 'ledger', ledgerLines: 0 } }))
    expect(tasks.length).toBeGreaterThan(0)
    expect(tasks.every((t) => t.id.startsWith('name:note:') && t.id.endsWith(':treble'))).toBe(true)
  })

  it('wants the spelling of the key: F sharp, not G flat', () => {
    const tasks = tasksFor('notes', naming({ keys: only('G:major'), clef: 'treble', range: { kind: 'keys', low: 66, high: 66 } }))
    const { prompt, question } = ask(tasks[0])
    expect(prompt.kind).toBe('staff')
    expect(isCorrectAnswer(question, { kind: 'note', pitchClass: pc('F#') })).toBe(true)
    expect(isCorrectAnswer(question, { kind: 'note', pitchClass: pc('Gb') })).toBe(false)
    expect(isCorrectAnswer(question, { kind: 'note', pitchClass: pc('F') })).toBe(false)
  })

  it('accepts any spelling of a heard note', () => {
    const tasks = tasksFor('notes', naming({ keys: only('G:major'), prompt: 'ear', range: { kind: 'keys', low: 66, high: 66 } }))
    expect(tasks[0].id.startsWith('ear:name:note:')).toBe(true)
    const { question } = ask(tasks[0])
    expect(isCorrectAnswer(question, { kind: 'note', pitchClass: pc('Gb') })).toBe(true)
  })
})

describe('scales', () => {
  it('names the key of a key signature', () => {
    const [task] = tasksFor('scales', naming({ keys: only('A:major'), prompt: 'name' }))
    const { prompt, question } = ask(task)
    expect(prompt.kind).toBe('keySignature')
    expect(question).toEqual({ kind: 'key', expected: pc('A'), mode: 'major' })
    expect(isCorrectAnswer(question, { kind: 'key', tonic: pc('A') })).toBe(true)
  })

  it('names a heard scale major or minor', () => {
    const [task] = tasksFor('scales', naming({ keys: only('A:minor'), modes: ['minor'], prompt: 'ear' }))
    expect(isCorrectAnswer(ask(task).question, { kind: 'mode', mode: 'minor' })).toBe(true)
    expect(isCorrectAnswer(ask(task).question, { kind: 'mode', mode: 'major' })).toBe(false)
  })
})

describe('intervals', () => {
  it('offers the chosen intervals as answers', () => {
    const tasks = tasksFor('intervals', naming({ keys: only('C:major'), intervals: ['P5', 'M3'], clef: 'treble' }))
    const { prompt, question } = ask(tasks[0])
    expect(prompt.kind).toBe('staff')
    expect(question).toMatchObject({ kind: 'interval', options: ['M3', 'P5'] })
  })
})

describe('chords', () => {
  const chordFilters = naming({ keys: only('C:major'), modes: ['major'], degrees: [1, 4], inversions: [0, 1], clef: 'treble' })

  it('names root, quality and inversion of a chord on the staff', () => {
    const tasks = tasksFor('chords', chordFilters)
    expect(tasks.every((t) => t.id.startsWith('name:chord:'))).toBe(true)
    const task = tasks.find((t) => t.id.startsWith('name:chord:F:major:inv1'))!
    const { question } = ask(task)
    expect(question).toMatchObject({ kind: 'chord', qualities: ['major'], inversions: [0, 1], enharmonic: false })
    expect(isCorrectAnswer(question, { kind: 'chord', root: pc('F'), quality: 'major', inversion: 1 })).toBe(true)
    expect(isCorrectAnswer(question, { kind: 'chord', root: pc('F'), quality: 'major', inversion: 0 })).toBe(false)
    expect(isCorrectAnswer(question, { kind: 'chord', root: pc('A'), quality: 'minor', inversion: 1 })).toBe(false)
  })

  it('shows a chord in its key and asks for the degree', () => {
    const tasks = tasksFor('chords', { ...chordFilters, degreePrompts: 'only' })
    const task = tasks.find((t) => t.id === 'name:chord:C:major:deg4:triad:inv0')!
    const { prompt, question } = ask(task)
    expect(prompt).toMatchObject({ kind: 'staff', clef: 'treble' })
    expect(question).toMatchObject({ kind: 'degree', degrees: [1, 4], inversions: [0, 1] })
    expect(isCorrectAnswer(question, { kind: 'degree', degree: 4, inversion: 0 })).toBe(true)
    expect(isCorrectAnswer(question, { kind: 'degree', degree: 1, inversion: 0 })).toBe(false)
  })

  it('is not fooled by the voicing: the shown solution is the shown chord', () => {
    const task = tasksFor('chords', { ...chordFilters, degreePrompts: 'only' })[0]
    const exercise = exerciseFor(task.category)
    const prompt = exercise.present(task, fixed)
    expect(prompt.kind === 'staff' && exercise.solution(task, prompt).chords).toEqual(prompt.kind === 'staff' && prompt.chords)
  })
})

describe('playing', () => {
  it('is unchanged when answering on the piano', () => {
    const ids = tasksFor('chords', { ...BASE_FILTERS, keys: only('C:major') }).map((t) => t.id)
    expect(ids.some(isNamingTaskId)).toBe(false)
  })
})
