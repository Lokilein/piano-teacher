import { describe, expect, it } from 'vitest'
import { DEGREES } from '@/theory'
import { BASE_FILTERS, CATEGORIES, exerciseFor } from './index'
import { parseTaskId } from './taskIds'

describe('parseTaskId', () => {
  it('reads back every generated task ID', () => {
    const filters = {
      ...BASE_FILTERS,
      keys: { kind: 'maxAccidentals' as const, max: 7 },
      playMode: 'harmonic' as const,
      chordSizes: ['triad' as const, 'seventh' as const],
      degrees: [...DEGREES],
      degreePrompts: 'also' as const,
    }
    for (const category of CATEGORIES) {
      for (const task of exerciseFor(category).generate(filters)) {
        expect(parseTaskId(task.id), task.id).toMatchObject({ category })
      }
    }
  })

  it('keeps the details of staff tasks', () => {
    expect(parseTaskId('note:F#4:treble')).toMatchObject({ pitch: { letter: 'F', accidental: 1, octave: 4 }, clef: 'treble' })
    expect(parseTaskId('note:Bb')).toEqual({ category: 'notes', pitchClass: { letter: 'B', accidental: -1 } })
    expect(parseTaskId('chord:D:major:inv1:F#4:bass')).toMatchObject({ inversion: 1, clef: 'bass', lowest: { octave: 4 } })
    expect(parseTaskId('chord:C:major:deg7:seventh:inv3')).toMatchObject({
      root: { letter: 'B', accidental: 0 },
      quality: 'halfdim7',
      inversion: 3,
      degree: { degree: 7, size: 'seventh' },
    })
    expect(parseTaskId('chord:C:major:deg7:triad:inv3')).toBeNull()
    expect(parseTaskId('interval:M3:up:E:mel')).toMatchObject({ interval: 'M3', playMode: 'melodic' })
    expect(parseTaskId('interval:P5:down:E4:treble:harm')).toMatchObject({ direction: 'down', playMode: 'harmonic', clef: 'treble' })
  })

  it('returns null for unknown formats', () => {
    expect(parseTaskId('sevenths:C:dom7')).toBeNull()
    expect(parseTaskId('chord:C:augmented:inv0')).toBeNull()
    expect(parseTaskId('note:X9:treble')).toBeNull()
  })
})
