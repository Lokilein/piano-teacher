import { describe, expect, it } from 'vitest'
import { keyId } from '@/theory'
import { earPath, exerciseFor, learningPath, pathKeys, programmeById, type Programme } from './index'

const allProgrammes = (): Programme[] => [
  ...learningPath().flatMap((g) => [...g.keys.flatMap((k) => k.steps), g.review]),
  ...earPath(),
]

describe('programmes', () => {
  it('walk the circle of fifths, each major followed by its relative minor', () => {
    expect(pathKeys().slice(0, 10).map(keyId)).toEqual([
      'C:major', 'A:minor', 'G:major', 'E:minor', 'F:major', 'D:minor', 'D:major', 'B:minor', 'Bb:major', 'G:minor',
    ])
    expect(pathKeys()).toHaveLength(30)
  })

  it('all create tasks', () => {
    for (const programme of allProgrammes()) {
      for (const part of programme.parts) {
        const tasks = exerciseFor(part.category).generate(part.filters)
        expect(tasks.length, `${programme.id} / ${part.category}`).toBeGreaterThan(0)
      }
    }
  })

  it('have unique IDs and can be found by them', () => {
    const ids = allProgrammes().map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(programmeById('path:G:major:scale')).toMatchObject({ kind: 'pathStep', step: 'scale' })
    expect(programmeById('ear:intervalsWide')).toMatchObject({ kind: 'earLevel' })
    expect(programmeById('nonsense')).toBeNull()
  })

  it('practise the primary triads of the key', () => {
    const triads = programmeById('path:C:major:primaryTriads')!
    const ids = exerciseFor('chords').generate(triads.parts[0].filters).map((t) => t.id)
    expect(ids.filter((id) => id.split(':').length === 4).sort()).toEqual([
      'chord:C:major:inv0', 'chord:F:major:inv0', 'chord:G:major:inv0',
    ])
  })

  it('end the ear path with absolute hearing, without a reference tone', () => {
    const levels = earPath()
    expect(levels[0].parts[0].filters).toMatchObject({ prompt: 'ear', intervals: ['P8', 'P5', 'M3'] })
    expect(levels.at(-1)!.parts[0].filters).toMatchObject({ prompt: 'ear', earReference: false })
  })
})
