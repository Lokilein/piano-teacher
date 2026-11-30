import { describe, expect, it } from 'vitest'
import {
  INTERVAL_NAMES,
  chordName,
  chordVoicing,
  intervalSemitones,
  midiOf,
  parsePitch,
  pitchId,
  transpose,
  voicingShape,
} from './index'

const t = (from: string, name: Parameters<typeof transpose>[1], dir: 'up' | 'down' = 'up') =>
  pitchId(transpose(parsePitch(from), name, dir)!)

describe('intervals', () => {
  it('spells intervals with the right letter', () => {
    expect(t('E4', 'M3')).toBe('G#4')
    expect(t('C4', 'm3')).toBe('Eb4')
    expect(t('C4', 'TT')).toBe('F#4')
    expect(t('B3', 'm2')).toBe('C4')
    expect(t('C4', 'P8')).toBe('C5')
    expect(t('F#4', 'M7')).toBe('E#5')
  })

  it('transposes downwards', () => {
    expect(t('E4', 'M3', 'down')).toBe('C4')
    expect(t('C4', 'm2', 'down')).toBe('B3')
    expect(t('C4', 'TT', 'down')).toBe('Gb3')
  })

  it('keeps the semitone distance for every interval', () => {
    for (const name of INTERVAL_NAMES) {
      const from = parsePitch('D4')
      expect(midiOf(transpose(from, name)!) - midiOf(from)).toBe(intervalSemitones(name))
    }
  })

  it('refuses spellings beyond double accidentals', () => {
    expect(transpose(parsePitch('B##4'), 'M3')).toBeNull()
  })
})

describe('chords', () => {
  const voicing = (root: string, quality: 'major' | 'minor', inversion: 0 | 1 | 2) =>
    chordVoicing(parsePitch(root), quality, inversion).map(pitchId)

  it('builds close-position inversions', () => {
    expect(voicing('C4', 'major', 0)).toEqual(['C4', 'E4', 'G4'])
    expect(voicing('C4', 'major', 1)).toEqual(['E4', 'G4', 'C5'])
    expect(voicing('C4', 'major', 2)).toEqual(['G4', 'C5', 'E5'])
    expect(voicing('F#3', 'minor', 0)).toEqual(['F#3', 'A3', 'C#4'])
    expect(voicing('Db4', 'major', 1)).toEqual(['F4', 'Ab4', 'Db5'])
  })

  it('describes the shape to play in any octave', () => {
    expect(voicingShape(chordVoicing(parsePitch('C4'), 'major', 1))).toEqual([0, 3, 8])
  })

  it('names chords', () => {
    expect(chordName(parsePitch('D4'), 'major', 1, 'german')).toBe('D-Dur, 1. Umkehrung')
    expect(chordName(parsePitch('F#4'), 'minor', 0, 'german')).toBe('fis-Moll, Grundstellung')
  })
})
