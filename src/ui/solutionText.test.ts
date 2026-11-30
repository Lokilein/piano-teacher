import { describe, expect, it } from 'vitest'
import { BASE_FILTERS, chordsExercise, intervalsExercise, notesExercise, scalesExercise } from '@/exercises'
import { solutionDetails, solutionNotes, solutionTitle } from './solutionText'

const solve = <T extends { id: string }>(
  exercise: { generate: Function; present: Function; solution: Function },
  filters: object,
  id: string,
) => {
  const task = (exercise.generate({ ...BASE_FILTERS, ...filters }) as T[]).find((t) => t.id === id)!
  return exercise.solution(task, exercise.present(task, () => 0))
}

describe('result page texts', () => {
  it('names chords with their inversion', () => {
    const solution = solve(chordsExercise, { keys: { kind: 'single', keyId: 'C:major' }, prompt: 'name' }, 'chord:C:major:inv1')
    expect(solutionTitle(solution, 'german')).toBe('1. Umkehrung C-Dur-Akkord')
    expect(solutionNotes(solution, 'german')).toBe('E–G–C')
  })

  it('names minor scales', () => {
    const solution = solve(scalesExercise, { keys: { kind: 'single', keyId: 'B:minor' } }, 'scale:B:minor')
    expect(solutionTitle(solution, 'german')).toBe('h-Moll-Tonleiter')
    expect(solutionNotes(solution, 'german')).toBe('H–Cis–D–E–Fis–G–A–H')
  })

  it('names intervals and notes', () => {
    const interval = solve(intervalsExercise, { keys: { kind: 'single', keyId: 'E:major' }, intervals: ['M3'], prompt: 'name' }, 'interval:M3:up:E:mel')
    expect(solutionTitle(interval, 'german')).toBe('Große Terz aufwärts')
    expect(solutionNotes(interval, 'german')).toBe('E–Gis')
    const note = solve(notesExercise, { keys: { kind: 'single', keyId: 'G:major' }, clef: 'treble' }, 'note:F#4:treble')
    expect(solutionTitle(note, 'german')).toBe('Fis4')
  })

  it('says which degree a chord is and what kind of seventh chord', () => {
    const tonic = solve(chordsExercise, { keys: { kind: 'single', keyId: 'C:major' }, prompt: 'name' }, 'chord:C:major:inv0')
    expect(solutionDetails(tonic, 'german')).toEqual(['Stufe I in C-Dur'])
    const g7 = solve(
      chordsExercise,
      { keys: { kind: 'maxAccidentals', max: 1 }, prompt: 'name', degrees: [5, 7], chordSizes: ['seventh'] },
      'chord:G:dom7:inv1',
    )
    expect(solutionTitle(g7, 'german')).toBe('1. Umkehrung G7')
    expect(solutionDetails(g7, 'german')).toEqual(['Dominantseptakkord', 'Stufe V in C-Dur · VII in a-Moll'])
    expect(solutionNotes(g7, 'german')).toBe('H–D–F–G')
  })
})
