import { describe, expect, it } from 'vitest'
import { midiOf } from '@/theory'
import {
  type ExerciseFilters,
  type Evaluator,
  type Prompt,
  type Verdict,
  BASE_FILTERS,
  chordsExercise,
  intervalsExercise,
  isEarTaskId,
  notesExercise,
  parseTaskId,
  scalesExercise,
  solutionKeys,
} from './index'

const ear = (changes: Partial<ExerciseFilters> = {}): ExerciseFilters => ({
  ...BASE_FILTERS,
  prompt: 'ear',
  keys: { kind: 'single', keyId: 'C:major' },
  earReference: false,
  ...changes,
})

function heardKeys(prompt: Prompt): number[][] {
  if (prompt.kind !== 'listen') throw new Error('expected a listen prompt')
  return prompt.steps.map((step) => step.map(midiOf))
}

function playSequence(evaluator: Evaluator, keys: number[]): Verdict[] {
  return keys.map((midi) => evaluator.handle({ type: 'on', midi, time: 0, held: new Set([midi]) }))
}

function playChord(evaluator: Evaluator, keys: number[]): Verdict {
  const held = new Set<number>()
  const verdicts = keys.map((midi) => evaluator.handle({ type: 'on', midi, time: 0, held: new Set(held.add(midi)) }))
  return verdicts.includes('error') ? 'error' : verdicts[verdicts.length - 1]
}

describe('ear training: notes', () => {
  it('makes one task per pitch class, played somewhere in the range', () => {
    const tasks = notesExercise.generate(ear({ clef: 'treble' }))
    expect(tasks.map((t) => t.id).sort()).toEqual(['ear:note:A', 'ear:note:B', 'ear:note:C', 'ear:note:D', 'ear:note:E', 'ear:note:F', 'ear:note:G'])
    expect(tasks.every((t) => isEarTaskId(t.id))).toBe(true)
    const c = tasks.find((t) => t.id === 'ear:note:C')!
    const prompt = notesExercise.present(c, Math.random)
    expect(prompt).toMatchObject({ kind: 'listen', category: 'notes', hint: null })
    expect(heardKeys(prompt)[0][0] % 12).toBe(0)
  })

  it('accepts any octave by default, only the heard key when exact', () => {
    const [anyTask] = notesExercise.generate(ear({ keys: { kind: 'single', keyId: 'C:major' }, clef: 'treble' })).filter((t) => t.id === 'ear:note:C')
    const prompt = notesExercise.present(anyTask, () => 0)
    const heard = heardKeys(prompt)[0][0]
    expect(notesExercise.createEvaluator(anyTask, prompt).handle({ type: 'on', midi: heard + 12, time: 0, held: new Set() })).toBe('success')

    const exactTasks = notesExercise.generate(ear({ earOctave: 'exact', clef: 'treble' }))
    expect(exactTasks.some((t) => t.id === 'ear:note:C4')).toBe(true)
    const c4 = exactTasks.find((t) => t.id === 'ear:note:C4')!
    const exactPrompt = notesExercise.present(c4, Math.random)
    const evaluator = notesExercise.createEvaluator(c4, exactPrompt)
    expect(evaluator.handle({ type: 'on', midi: 72, time: 0, held: new Set() })).toBe('error')
    expect(evaluator.handle({ type: 'on', midi: 60, time: 0, held: new Set() })).toBe('success')
  })

  it('treats enharmonic spellings as one sound', () => {
    // F♯ (G major) and G♭ (D♭ major) are the same key.
    const tasks = notesExercise.generate(ear({ keys: { kind: 'maxAccidentals', max: 5 }, earOctave: 'exact', clef: 'treble' }))
    const ids = tasks.map((t) => t.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.filter((id) => id.startsWith('ear:note:F#4') || id.startsWith('ear:note:Gb4'))).toEqual(['ear:note:F#4'])
  })

  it('plays the tonic first as a reference tone and keeps such tasks apart', () => {
    const tasks = notesExercise.generate(ear({ keys: { kind: 'single', keyId: 'G:major' }, earReference: true, clef: 'treble' }))
    expect(tasks.every((t) => t.id.endsWith(':ref'))).toBe(true)
    const e = tasks.find((t) => t.id === 'ear:note:E:ref')!
    const prompt = notesExercise.present(e, Math.random)
    if (prompt.kind !== 'listen') throw new Error('expected listen')
    expect(prompt.hint).toEqual({ role: 'reference', pitchClass: { letter: 'G', accidental: 0 } })
    const [reference, target] = prompt.performance
    expect(reference.midi % 12).toBe(7) // G
    expect(target.midi - reference.midi).toBe(9) // E is a major sixth above the G below it
    expect(target.startMs).toBeGreaterThan(reference.startMs + reference.durationMs)
    // Only the heard note is the answer, not the reference.
    expect(heardKeys(prompt)).toEqual([[target.midi]])
    expect(parseTaskId('ear:note:E:ref')).toMatchObject({ ear: true, reference: true })
  })

  it('does not create reading tasks in ear mode and vice versa', () => {
    expect(notesExercise.generate(ear()).every((t) => t.kind === 'ear')).toBe(true)
    expect(notesExercise.generate({ ...BASE_FILTERS, prompt: 'both' }).some((t) => t.kind === 'ear')).toBe(false)
  })
})

describe('ear training: scales', () => {
  it('plays the scale and shows the tonic as a hint', () => {
    const [task] = scalesExercise.generate(ear({ keys: { kind: 'single', keyId: 'A:minor' }, modes: ['minor'] }))
    expect(task.id).toBe('ear:scale:A:minor')
    const prompt = scalesExercise.present(task, Math.random)
    expect(prompt).toMatchObject({ kind: 'listen', hint: { role: 'start', pitchClass: { letter: 'A', accidental: 0 } } })
    const keys = heardKeys(prompt).flat()
    expect(keys).toHaveLength(8)
    expect(keys.map((k) => k - keys[0])).toEqual([0, 2, 3, 5, 7, 8, 10, 12])
    const evaluator = scalesExercise.createEvaluator(task, prompt)
    expect(playSequence(evaluator, [57, 59, 60, 62, 64, 65, 67, 69]).at(-1)).toBe('success')
    expect(solutionKeys(scalesExercise.solution(task, prompt))).toEqual(keys)
  })

  it('can hide the hint', () => {
    const [task] = scalesExercise.generate(ear({ earHint: false }))
    expect(scalesExercise.present(task, Math.random)).toMatchObject({ hint: null })
  })

  it('plays the scale within the range of the clef', () => {
    const [task] = scalesExercise.generate(ear({ clef: 'bass', modes: ['major'] }))
    for (let i = 0; i < 10; i++) {
      const keys = heardKeys(scalesExercise.present(task, Math.random)).flat()
      expect(Math.max(...keys)).toBeLessThanOrEqual(60 + 4) // bass clef with 2 ledger lines ends at E4
    }
  })
})

describe('ear training: chords', () => {
  it('creates ear tasks per chord and inversion, without degree prompts', () => {
    const ids = chordsExercise.generate(ear({ degreePrompts: 'also' })).map((t) => t.id)
    expect(ids).toEqual(['ear:chord:C:major:inv0', 'ear:chord:C:major:inv1', 'ear:chord:C:major:inv2'])
  })

  it('plays the chord in the chosen style and names the lowest note', () => {
    const [task] = chordsExercise.generate(ear({ inversions: [1], chordStyle: 'broken' }))
    const prompt = chordsExercise.present(task, Math.random)
    if (prompt.kind !== 'listen') throw new Error('expected listen')
    expect(prompt.hint).toEqual({ role: 'lowest', pitchClass: { letter: 'E', accidental: 0 } })
    const starts = prompt.performance.map((n) => n.startMs)
    expect(new Set(starts).size).toBe(3) // broken: one note after the other
    const [lowest] = heardKeys(prompt)[0]
    expect(lowest % 12).toBe(4)
  })

  it('accepts the heard chord in any octave, or only in the heard one', () => {
    const [task] = chordsExercise.generate(ear({ inversions: [0] }))
    const prompt = chordsExercise.present(task, Math.random)
    const keys = heardKeys(prompt)[0]
    expect(playChord(chordsExercise.createEvaluator(task, prompt), keys.map((k) => k + 12))).toBe('success')
    const [exact] = chordsExercise.generate(ear({ inversions: [0], earOctave: 'exact' }))
    const exactPrompt = chordsExercise.present(exact, Math.random)
    const exactKeys = heardKeys(exactPrompt)[0]
    expect(playChord(chordsExercise.createEvaluator(exact, exactPrompt), exactKeys.map((k) => k + 12))).toBe('error')
    expect(playChord(chordsExercise.createEvaluator(exact, exactPrompt), exactKeys)).toBe('success')
  })
})

describe('ear training: intervals', () => {
  it('plays start and target; the start note is the hint', () => {
    const tasks = intervalsExercise.generate(ear({ intervals: ['M3'], direction: 'up' }))
    const task = tasks.find((t) => t.id === 'ear:interval:M3:up:E:mel')!
    const prompt = intervalsExercise.present(task, Math.random)
    expect(prompt).toMatchObject({ kind: 'listen', hint: { role: 'start', pitchClass: { letter: 'E', accidental: 0 } } })
    const [[start], [target]] = heardKeys(prompt)
    expect(target - start).toBe(4)
    expect(playSequence(intervalsExercise.createEvaluator(task, prompt), [52, 56]).at(-1)).toBe('success')
  })

  it('finds the heard start of a harmonic octave downwards for an exact answer', () => {
    const tasks = intervalsExercise.generate(ear({ intervals: ['P8'], direction: 'down', playMode: 'harmonic', earOctave: 'exact' }))
    const task = tasks.find((t) => t.id === 'ear:interval:P8:down:C:harm')!
    const prompt = intervalsExercise.present(task, Math.random)
    const [[low, high]] = heardKeys(prompt)
    expect(high - low).toBe(12)
    expect(playChord(intervalsExercise.createEvaluator(task, prompt), [low, high])).toBe('success')
    expect(playChord(intervalsExercise.createEvaluator(task, prompt), [low + 12, high + 12])).toBe('error')
  })
})

describe('ear-training task IDs', () => {
  it('are read back with the ear mark', () => {
    expect(parseTaskId('ear:note:C')).toMatchObject({ category: 'notes', ear: true, pitchClass: { letter: 'C' } })
    expect(parseTaskId('ear:note:F#4')).toMatchObject({ category: 'notes', ear: true, pitch: { letter: 'F', accidental: 1, octave: 4 } })
    expect(parseTaskId('ear:scale:A:minor')).toMatchObject({ category: 'scales', ear: true })
    expect(parseTaskId('ear:chord:D:major:inv1')).toMatchObject({ category: 'chords', ear: true, inversion: 1 })
    expect(parseTaskId('ear:interval:M3:up:E:harm')).toMatchObject({ category: 'intervals', ear: true, playMode: 'harmonic' })
    expect(parseTaskId('note:C')?.ear).toBeUndefined()
  })
})

describe('intervals: keys of a task', () => {
  it('only lists keys that contain the start note (regression: shared key list)', () => {
    for (const prompt of ['name', 'staff', 'ear'] as const) {
      const tasks = intervalsExercise.generate({ ...BASE_FILTERS, prompt })
      const bFlat = tasks.find((t) => t.id.startsWith('interval:M3:up:Bb') || t.id.startsWith('ear:interval:M3:up:Bb'))!
      expect(bFlat.keyIds.sort()).toEqual(['Bb:major', 'D:minor', 'F:major', 'G:minor'])
    }
  })
})
