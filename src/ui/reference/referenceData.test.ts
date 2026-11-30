import { describe, expect, it } from 'vitest'
import { parseKeyId, parsePitchClass, pitchClassId, scalePitchClasses } from '@/theory'
import { chordFunctions, rootOptions, scaleInClef, scaleSteps } from './referenceData'

describe('reference data', () => {
  it('lists the roots chromatically with their enharmonic spellings', () => {
    const ids = rootOptions().map(pitchClassId)
    expect(ids.join(' ')).toBe('C C# Db D D# Eb E F F# Gb G G# Ab A A# Bb B Cb')
    expect(ids).toContain('Cb')
  })

  it('finds every key in which a chord is a degree chord', () => {
    const functions = chordFunctions(parsePitchClass('G'), 'dom7').map((f) => `${f.degree}:${pitchClassId(f.key.tonic)}:${f.key.mode}`)
    expect(functions).toEqual(['5:C:major', '7:A:minor'])
  })

  it('shows the whole-/half-step pattern of a scale', () => {
    expect(scaleSteps(scaleInClef(scalePitchClasses(parseKeyId('D:major')), true)).join('')).toBe('GGHGGGH')
    expect(scaleSteps(scaleInClef(scalePitchClasses(parseKeyId('F#:minor')), true)).join('')).toBe('GHGGHGG')
  })
})
