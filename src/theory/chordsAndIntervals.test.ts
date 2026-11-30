import { describe, expect, it } from 'vitest'
import {
  ALL_KEYS,
  DEGREES,
  INTERVAL_NAMES,
  type Pitch,
  chordName,
  chordSymbol,
  chordTones,
  degreeName,
  diatonicChord,
  inversionsOf,
  isWritable,
  parsePitchClass,
  parseKeyId,
  pitchClassName,
  pitchName,
  spelledIntervalName,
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

describe('seventh chords, diminished triads and scale degrees', () => {
  const names = (pitches: Pitch[]) => pitches.map((p) => pitchName(p, 'german')).join(' ')

  it('spells diminished and seventh chords as stacked thirds', () => {
    expect(names(chordTones(parsePitch('B3'), 'diminished'))).toBe('H3 D4 F4')
    expect(names(chordTones(parsePitch('G3'), 'dom7'))).toBe('G3 H3 D4 F4')
    expect(names(chordTones(parsePitch('C4'), 'maj7'))).toBe('C4 E4 G4 H4')
    expect(names(chordTones(parsePitch('D4'), 'min7'))).toBe('D4 F4 A4 C5')
    expect(names(chordTones(parsePitch('B3'), 'halfdim7'))).toBe('H3 D4 F4 A4')
  })

  it('has a 3rd inversion only for seventh chords', () => {
    expect(inversionsOf('major')).toEqual([0, 1, 2])
    expect(inversionsOf('dom7')).toEqual([0, 1, 2, 3])
    expect(names(chordVoicing(parsePitch('G3'), 'dom7', 3))).toBe('F4 G4 H4 D5')
  })

  it('builds the chords on the degrees of C major and A minor', () => {
    const quality = (key: string, size: 'triad' | 'seventh') =>
      DEGREES.map((d) => diatonicChord(parseKeyId(key), d, size)!.quality)
    expect(quality('C:major', 'triad')).toEqual(['major', 'minor', 'minor', 'major', 'major', 'minor', 'diminished'])
    expect(quality('C:major', 'seventh')).toEqual(['maj7', 'min7', 'min7', 'maj7', 'dom7', 'min7', 'halfdim7'])
    expect(quality('A:minor', 'triad')).toEqual(['minor', 'diminished', 'major', 'minor', 'minor', 'major', 'major'])
    expect(quality('A:minor', 'seventh')).toEqual(['min7', 'halfdim7', 'maj7', 'min7', 'min7', 'maj7', 'dom7'])
  })

  it('can write every degree chord of every key', () => {
    for (const key of ALL_KEYS)
      for (const degree of DEGREES)
        for (const size of ['triad', 'seventh'] as const) {
          const chord = diatonicChord(key, degree, size)!
          expect(() => chordTones({ ...chord.root, octave: 4 }, chord.quality)).not.toThrow()
        }
    // F♯ major, VII: E♯ diminished – spelled with E♯, not F.
    expect(pitchClassName(diatonicChord(parseKeyId('F#:major'), 7, 'triad')!.root, 'german')).toBe('Eis')
  })

  it('names chords and degrees in German', () => {
    expect(chordSymbol(parsePitch('B3'), 'diminished', 'german')).toBe('h-vermindert')
    expect(chordSymbol(parsePitch('F#3'), 'dom7', 'german')).toBe('Fis7')
    expect(chordSymbol(parsePitch('B3'), 'halfdim7', 'german')).toBe('Hm7♭5')
    expect(chordName(parsePitch('G3'), 'dom7', 3, 'german')).toBe('G7, 3. Umkehrung')
    expect(degreeName(2, parseKeyId('C:major'), 'german')).toBe('Stufe II in C-Dur')
  })

  it('builds sus chords with second or fourth instead of the third, only in root position', () => {
    expect(names(chordTones(parsePitch('C4'), 'sus2'))).toBe('C4 D4 G4')
    expect(names(chordTones(parsePitch('C4'), 'sus4'))).toBe('C4 F4 G4')
    expect(names(chordTones(parsePitch('B3'), 'sus4'))).toBe('H3 E4 Fis4')
    expect(inversionsOf('sus4')).toEqual([0])
    expect(chordSymbol(parsePitch('F#3'), 'sus4', 'german')).toBe('Fissus4')
  })

  it('has sus chords on a degree only where the scale provides them', () => {
    const sus = (kind: 'sus2' | 'sus4') =>
      DEGREES.map((d) => diatonicChord(parseKeyId('C:major'), d, kind)?.quality ?? '–').join(' ')
    // sus4 on IV would need B♭, on VII F♯; sus2 on III would need F♯, on VII C♯.
    expect(sus('sus4')).toBe('sus4 sus4 sus4 – sus4 sus4 –')
    expect(sus('sus2')).toBe('sus2 sus2 – sus2 sus2 sus2 –')
    for (const key of ALL_KEYS) expect(diatonicChord(key, 1, 'sus4')).not.toBeNull()
  })

  it('names the interval between any two notes from letters and semitones', () => {
    const between = (a: string, b: string) => spelledIntervalName(parsePitch(a), parsePitch(b))
    expect(between('C4', 'E4')).toBe('große Terz')
    expect(between('E4', 'G4')).toBe('kleine Terz')
    expect(between('B3', 'F4')).toBe('verminderte Quinte')
    expect(between('F4', 'B4')).toBe('übermäßige Quarte')
    expect(between('G4', 'C5')).toBe('reine Quarte')
    expect(between('C4', 'C5')).toBe('reine Oktave')
    expect(between('C4', 'Bb4')).toBe('kleine Septime')
  })

  it('builds augmented triads from two major thirds, root position only', () => {
    expect(names(chordTones(parsePitch('C4'), 'augmented'))).toBe('C4 E4 Gis4')
    expect(names(chordTones(parsePitch('E4'), 'augmented'))).toBe('E4 Gis4 His4')
    expect(inversionsOf('augmented')).toEqual([0])
    expect(chordSymbol(parsePitch('C4'), 'augmented', 'german')).toBe('C-übermäßig')
    expect(isWritable(parsePitchClass('B#'), 'augmented')).toBe(false)
    expect(pitchClassName(parsePitchClass('B#'), 'german')).toBe('His')
    expect(pitchClassName(parsePitchClass('B##'), 'german')).toBe('Hisis')
  })
})
