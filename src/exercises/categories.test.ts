import { describe, expect, it } from 'vitest'
import { pitchClassId, pitchId } from '@/theory'
import {
  type ExerciseFilters,
  type NoteInput,
  BASE_FILTERS,
  chordsExercise,
  intervalsExercise,
  scalesExercise,
  solutionKeys,
} from './index'
import type { Evaluator, Verdict } from './types'

const filters = (changes: Partial<ExerciseFilters>): ExerciseFilters => ({ ...BASE_FILTERS, ...changes })
const cMajorOnly = { kind: 'single', keyId: 'C:major' } as const

/** Presses the keys one after another and keeps them held; any error wins. */
function playChord(evaluator: Evaluator, keys: number[]): Verdict {
  const held = new Set<number>()
  const verdicts = keys.map((midi) => {
    held.add(midi)
    return evaluator.handle({ type: 'on', midi, time: 0, held: new Set(held) })
  })
  return verdicts.includes('error') ? 'error' : verdicts[verdicts.length - 1]
}

function playSequence(evaluator: Evaluator, keys: number[]): Verdict[] {
  return keys.map((midi): Verdict => evaluator.handle({ type: 'on', midi, time: 0, held: new Set([midi]) } as NoteInput))
}

describe('scales', () => {
  it('creates one task per key and mode', () => {
    const ids = scalesExercise.generate(filters({ keys: { kind: 'maxAccidentals', max: 1 } })).map((t) => t.id)
    expect(ids.sort()).toEqual(['scale:A:minor', 'scale:C:major', 'scale:D:minor', 'scale:E:minor', 'scale:F:major', 'scale:G:major'])
    const majorOnly = scalesExercise.generate(filters({ keys: { kind: 'maxAccidentals', max: 1 }, modes: ['major'] }))
    expect(majorOnly).toHaveLength(3)
  })

  it('asks by name or by key signature', () => {
    const [task] = scalesExercise.generate(filters({ keys: { kind: 'single', keyId: 'A:major' }, prompt: 'staff' }))
    expect(scalesExercise.present(task, Math.random).kind).toBe('keySignature')
    const [byName] = scalesExercise.generate(filters({ keys: { kind: 'single', keyId: 'A:major' }, prompt: 'name' }))
    expect(scalesExercise.present(byName, Math.random)).toMatchObject({ kind: 'scaleName' })
  })

  it('accepts F♯ natural minor upwards', () => {
    const [task] = scalesExercise.generate(filters({ keys: { kind: 'single', keyId: 'F#:minor' } }))
    const evaluator = scalesExercise.createEvaluator(task, scalesExercise.present(task, Math.random))
    expect(playSequence(evaluator, [54, 56, 57, 59, 61, 62, 64, 66]).at(-1)).toBe('success')
  })

  it('shows the spelled scale as solution', () => {
    const [task] = scalesExercise.generate(filters({ keys: { kind: 'single', keyId: 'F#:minor' } }))
    const solution = scalesExercise.solution(task, scalesExercise.present(task, Math.random))
    expect(solution.chords.flat().map(pitchClassId)).toEqual(['F#', 'G#', 'A', 'B', 'C#', 'D', 'E', 'F#'])
    expect(solutionKeys(solution)).toEqual([66, 68, 69, 71, 73, 74, 76, 78])
    expect(solution.label).toEqual({ kind: 'scale', key: task.key })
  })
})

describe('chords', () => {
  it('creates name tasks with the IDs from the specification', () => {
    const ids = chordsExercise.generate(filters({ keys: { kind: 'single', keyId: 'D:major' }, prompt: 'name' })).map((t) => t.id)
    expect(ids).toEqual(['chord:D:major:inv0', 'chord:D:major:inv1', 'chord:D:major:inv2'])
  })

  it('places staff chords only where all notes fit the range', () => {
    const tasks = chordsExercise.generate(
      filters({ keys: cMajorOnly, prompt: 'staff', clef: 'treble', inversions: [0], range: { kind: 'ledger', ledgerLines: 0 } }),
    )
    // C4 needs a ledger line, C6 too: only C5 E5 G5 fits the five lines plus the spaces around them.
    expect(tasks.map((t) => t.id)).toEqual(['chord:C:major:inv0:C5:treble'])
  })

  it('accepts a named inversion in any octave but not another inversion', () => {
    const [task] = chordsExercise.generate(filters({ keys: cMajorOnly, prompt: 'name', inversions: [1] }))
    const prompt = chordsExercise.present(task, Math.random)
    expect(playChord(chordsExercise.createEvaluator(task, prompt), [40, 43, 48])).toBe('success')
    expect(playChord(chordsExercise.createEvaluator(task, prompt), [48, 52, 55])).toBe('error')
    const solution = chordsExercise.solution(task, prompt)
    expect(solutionKeys(solution)).toEqual([64, 67, 72])
    expect(solution.label).toMatchObject({ kind: 'chord', quality: 'major', inversion: 1 })
    expect(solution.chords).toHaveLength(1)
  })

  it('requires the exact keys on the staff', () => {
    const tasks = chordsExercise.generate(filters({ keys: cMajorOnly, prompt: 'staff', inversions: [0], clef: 'treble' }))
    const task = tasks.find((t) => t.id === 'chord:C:major:inv0:C4:treble')!
    const prompt = chordsExercise.present(task, Math.random)
    expect(prompt).toMatchObject({ kind: 'staff' })
    expect(playChord(chordsExercise.createEvaluator(task, prompt), [60, 64, 67])).toBe('success')
    expect(playChord(chordsExercise.createEvaluator(task, prompt), [72, 76, 79])).toBe('error')
  })
})

describe('intervals', () => {
  it('names a major third up from E with a spelled G♯', () => {
    const tasks = intervalsExercise.generate(
      filters({ keys: { kind: 'single', keyId: 'E:major' }, intervals: ['M3'], prompt: 'staff', clef: 'treble' }),
    )
    const task = tasks.find((t) => t.id === 'interval:M3:up:E4:treble:mel')!
    expect(task.kind === 'staff' && pitchId(task.target)).toBe('G#4')
  })

  it('accepts a melodic interval by name in any octave', () => {
    const [task] = intervalsExercise
      .generate(filters({ keys: cMajorOnly, intervals: ['P5'], prompt: 'name' }))
      .filter((t) => t.id === 'interval:P5:up:D:mel')
    const evaluator = intervalsExercise.createEvaluator(task, intervalsExercise.present(task, Math.random))
    expect(playSequence(evaluator, [38, 45])).toEqual(['pending', 'success'])
  })

  it('accepts a harmonic interval downwards when both keys are held', () => {
    const [task] = intervalsExercise
      .generate(filters({ keys: cMajorOnly, intervals: ['M3'], direction: 'down', playMode: 'harmonic', prompt: 'name' }))
      .filter((t) => t.id === 'interval:M3:down:E:harm')
    const evaluator = intervalsExercise.createEvaluator(task, intervalsExercise.present(task, Math.random))
    expect(playChord(evaluator, [64, 60])).toBe('success')
  })

  it('can restrict to intervals inside the key', () => {
    const all = intervalsExercise.generate(filters({ keys: cMajorOnly, intervals: ['M3'], prompt: 'name' }))
    const diatonic = intervalsExercise.generate(filters({ keys: cMajorOnly, intervals: ['M3'], prompt: 'name', diatonicOnly: true }))
    expect(all).toHaveLength(7)
    // Major thirds within C major: C–E, F–A, G–B.
    expect(diatonic.map((t) => t.id).sort()).toEqual(['interval:M3:up:C:mel', 'interval:M3:up:F:mel', 'interval:M3:up:G:mel'])
  })

  it('solves an interval with its name and both notes', () => {
    const [task] = intervalsExercise
      .generate(filters({ keys: { kind: 'single', keyId: 'E:major' }, intervals: ['M3'], prompt: 'name' }))
      .filter((t) => t.id === 'interval:M3:up:E:mel')
    const solution = intervalsExercise.solution(task, intervalsExercise.present(task, Math.random))
    expect(solution.label).toEqual({ kind: 'interval', interval: 'M3', direction: 'up' })
    expect(solution.chords.map((c) => c.map(pitchId))).toEqual([['E4'], ['G#4']])
  })

  it('shows melodic intervals as two notes in sequence and harmonic ones stacked', () => {
    const base = { keys: cMajorOnly, intervals: ['M3' as const], prompt: 'staff' as const, clef: 'treble' as const }
    const [melodic] = intervalsExercise.generate(filters(base))
    const [harmonic] = intervalsExercise.generate(filters({ ...base, playMode: 'harmonic' }))
    expect(intervalsExercise.present(melodic, Math.random)).toMatchObject({ kind: 'staff', chords: [[{}], [{}]] })
    expect(intervalsExercise.present(harmonic, Math.random)).toMatchObject({ kind: 'staff', chords: [[{}, {}]] })
  })
})

describe('chords on scale degrees, seventh chords and degree prompts', () => {
  const cMajor = { keys: { kind: 'single' as const, keyId: 'C:major' }, prompt: 'name' as const }

  it('practises only the tonic triads by default', () => {
    const tasks = chordsExercise.generate(filters({ ...cMajor }))
    expect(tasks.map((t) => t.id)).toEqual(['chord:C:major:inv0', 'chord:C:major:inv1', 'chord:C:major:inv2'])
  })

  it('builds the chords of all degrees, with the diminished triad on VII', () => {
    const tasks = chordsExercise.generate(filters({ ...cMajor, degrees: [1, 2, 3, 4, 5, 6, 7], inversions: [0] }))
    expect(tasks.map((t) => t.id)).toContain('chord:B:diminished:inv0')
    expect(tasks).toHaveLength(7)
  })

  it('adds the 3rd inversion only for seventh chords', () => {
    const tasks = chordsExercise.generate(filters({ ...cMajor, degrees: [5], chordSizes: ['triad', 'seventh'] }))
    expect(tasks.map((t) => t.id)).toEqual([
      'chord:G:major:inv0',
      'chord:G:major:inv1',
      'chord:G:major:inv2',
      'chord:G:dom7:inv0',
      'chord:G:dom7:inv1',
      'chord:G:dom7:inv2',
      'chord:G:dom7:inv3',
    ])
    const [g7third] = tasks.slice(-1)
    const prompt = chordsExercise.present(g7third, Math.random)
    // F G H D, in any octave.
    expect(playChord(chordsExercise.createEvaluator(g7third, prompt), [53, 55, 59, 62])).toBe('success')
    expect(playChord(chordsExercise.createEvaluator(g7third, prompt), [55, 59, 62, 65])).toBe('error')
  })

  it('names the degrees a chord has in all selected keys', () => {
    const tasks = chordsExercise.generate(
      filters({ keys: { kind: 'maxAccidentals', max: 1 }, modes: ['major'], prompt: 'name', degrees: [1, 4, 5], inversions: [0] }),
    )
    const cChord = tasks.find((t) => t.id === 'chord:C:major:inv0')!
    const label = chordsExercise.solution(cChord, chordsExercise.present(cChord, Math.random)).label
    expect(label.kind === 'chord' && label.functions.map((f) => `${f.degree} ${f.key.tonic.letter}`)).toEqual(['1 C', '4 G', '5 F'])
  })

  it('asks by degree only when switched on', () => {
    const also = chordsExercise.generate(filters({ ...cMajor, degrees: [2], inversions: [0], degreePrompts: 'also' }))
    expect(also.map((t) => t.id)).toEqual(['chord:C:major:deg2:triad:inv0', 'chord:D:minor:inv0'])
    const only = chordsExercise.generate(filters({ ...cMajor, degrees: [2], inversions: [0], degreePrompts: 'only' }))
    expect(only.map((t) => t.id)).toEqual(['chord:C:major:deg2:triad:inv0'])

    const [task] = only
    const prompt = chordsExercise.present(task, Math.random)
    expect(prompt).toMatchObject({ kind: 'chordDegree', degree: 2, chordKind: 'triad', inversion: 0 })
    expect(playChord(chordsExercise.createEvaluator(task, prompt), [50, 53, 57])).toBe('success') // D F A
    const solution = chordsExercise.solution(task, prompt)
    expect(solutionKeys(solution)).toEqual([62, 65, 69])
    expect(solution.label).toMatchObject({ kind: 'chord', quality: 'minor', functions: [{ degree: 2 }] })
  })
})

describe('sus chords', () => {
  it('adds sus2 and sus4 in root position only, also by degree', () => {
    const tasks = chordsExercise.generate(
      filters({ keys: { kind: 'single', keyId: 'C:major' }, prompt: 'name', chordSizes: ['sus'], degrees: [1, 4], degreePrompts: 'also' }),
    )
    // IV in C major only has sus2 (F–G–C); sus4 would need B♭.
    expect(tasks.map((t) => t.id).sort()).toEqual([
      'chord:C:major:deg1:sus2:inv0',
      'chord:C:major:deg1:sus4:inv0',
      'chord:C:major:deg4:sus2:inv0',
      'chord:C:sus2:inv0',
      'chord:C:sus4:inv0',
      'chord:F:sus2:inv0',
    ])
    const csus4 = tasks.find((t) => t.id === 'chord:C:sus4:inv0')!
    const prompt = chordsExercise.present(csus4, Math.random)
    expect(playChord(chordsExercise.createEvaluator(csus4, prompt), [48, 53, 55])).toBe('success') // C F G
    expect(playChord(chordsExercise.createEvaluator(csus4, prompt), [48, 52, 55])).toBe('error') // C E G
  })
})

describe('augmented triads', () => {
  it('builds them on the notes of the chosen degrees, root position, no degree prompts', () => {
    const tasks = chordsExercise.generate(
      filters({ keys: { kind: 'single', keyId: 'C:major' }, prompt: 'name', chordSizes: ['augmented'], degrees: [1, 5], degreePrompts: 'also' }),
    )
    expect(tasks.map((t) => t.id)).toEqual(['chord:C:augmented:inv0', 'chord:G:augmented:inv0'])
    const [caug] = tasks
    const prompt = chordsExercise.present(caug, Math.random)
    expect(playChord(chordsExercise.createEvaluator(caug, prompt), [48, 52, 56])).toBe('success') // C E G#
    expect(chordsExercise.solution(caug, prompt).label).toMatchObject({ quality: 'augmented', functions: [] })
  })

  it('skips chords that cannot be written and stays clear of all keys and degrees', () => {
    const all = chordsExercise.generate(
      filters({ keys: { kind: 'maxAccidentals', max: 7 }, chordSizes: ['augmented'], degrees: [1, 2, 3, 4, 5, 6, 7] }),
    )
    expect(all.length).toBeGreaterThan(0)
    expect(all.every((t) => t.inversion === 0)).toBe(true)
  })
})
