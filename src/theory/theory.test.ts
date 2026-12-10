import { describe, expect, it } from 'vitest'
import {
  ALL_KEYS,
  isInRange,
  keyName,
  keysWithMaxAccidentals,
  ledgerLines,
  midiOf,
  parseKeyId,
  parsePitch,
  pitchClassId,
  pitchClassName,
  pitchId,
  placeGroupOnStaff,
  placeOnStaff,
  relativeKey,
  scalePitchClasses,
  signatureFifths,
  spellInKey,
  printedAccidental,
} from './index'

const scale = (id: string) => scalePitchClasses(parseKeyId(id)).map(pitchClassId).join(' ')

describe('pitch', () => {
  it('maps written notes to key numbers', () => {
    expect(midiOf(parsePitch('C4'))).toBe(60)
    expect(midiOf(parsePitch('A0'))).toBe(21)
    expect(midiOf(parsePitch('C8'))).toBe(108)
  })

  it('lets enharmonic spellings hit the same key', () => {
    expect(midiOf(parsePitch('F#4'))).toBe(midiOf(parsePitch('Gb4')))
  })

  it('keeps the octave with the letter, not the key', () => {
    expect(midiOf(parsePitch('Cb5'))).toBe(midiOf(parsePitch('B4')))
    expect(midiOf(parsePitch('B#3'))).toBe(midiOf(parsePitch('C4')))
  })

  it('round-trips ids', () => {
    for (const id of ['C4', 'F#3', 'Bb0', 'C##5', 'Ebb2']) expect(pitchId(parsePitch(id))).toBe(id)
  })
})

describe('keys and scales', () => {
  it('has 15 major and 15 minor keys', () => {
    expect(ALL_KEYS.filter((k) => k.mode === 'major')).toHaveLength(15)
    expect(ALL_KEYS.filter((k) => k.mode === 'minor')).toHaveLength(15)
  })

  it('spells major scales with one letter per degree', () => {
    expect(scale('G:major')).toBe('G A B C D E F#')
    expect(scale('Db:major')).toBe('Db Eb F Gb Ab Bb C')
    expect(scale('Gb:major')).toBe('Gb Ab Bb Cb Db Eb F')
    expect(scale('C#:major')).toBe('C# D# E# F# G# A# B#')
  })

  it('spells natural minor scales', () => {
    expect(scale('A:minor')).toBe('A B C D E F G')
    expect(scale('F#:minor')).toBe('F# G# A B C# D E')
    expect(scale('Eb:minor')).toBe('Eb F Gb Ab Bb Cb Db')
  })

  it('computes key signatures', () => {
    expect(signatureFifths(parseKeyId('A:major'))).toBe(3)
    expect(signatureFifths(parseKeyId('F#:minor'))).toBe(3)
    expect(signatureFifths(parseKeyId('Db:major'))).toBe(-5)
    expect(pitchClassId(relativeKey(parseKeyId('A:major')).tonic)).toBe('F#')
  })

  it('filters keys by number of accidentals', () => {
    expect(keysWithMaxAccidentals(0).map((k) => pitchClassId(k.tonic))).toEqual(['C', 'A'])
    expect(keysWithMaxAccidentals(1)).toHaveLength(6)
  })

  it('spells key numbers according to the key', () => {
    expect(pitchId(spellInKey(66, parseKeyId('G:major')))).toBe('F#4')
    expect(pitchId(spellInKey(66, parseKeyId('Db:major')))).toBe('Gb4')
    expect(pitchId(spellInKey(71, parseKeyId('Gb:major')))).toBe('Cb5')
    expect(pitchId(spellInKey(60, parseKeyId('C#:major')))).toBe('B#3')
    expect(pitchId(spellInKey(70, parseKeyId('C:major')))).toBe('A#4')
    expect(pitchId(spellInKey(70, parseKeyId('F:major')))).toBe('Bb4')
  })
})

describe('naming', () => {
  const pc = (id: string) => parsePitch(id + '4')

  it('uses German names with H', () => {
    expect(['B', 'Bb', 'Eb', 'Ab', 'F#', 'Gb', 'Cb', 'E#', 'Bbb', 'F##'].map((id) => pitchClassName(pc(id), 'german'))).toEqual(
      ['H', 'B', 'Es', 'As', 'Fis', 'Ges', 'Ces', 'Eis', 'Heses', 'Fisis'],
    )
  })

  it('uses English names with accidental signs', () => {
    expect(pitchClassName(pc('Bb'), 'english')).toBe('B♭')
    expect(pitchClassName(pc('F#'), 'english')).toBe('F♯')
  })

  it('names keys', () => {
    expect(keyName(parseKeyId('A:major'), 'german')).toBe('A-Dur')
    expect(keyName(parseKeyId('F#:minor'), 'german')).toBe('fis-Moll')
    expect(keyName(parseKeyId('Bb:major'), 'german')).toBe('B-Dur')
    expect(keyName(parseKeyId('F#:minor'), 'english')).toBe('F♯ minor')
  })
})

describe('staff', () => {
  it('counts ledger lines', () => {
    expect(ledgerLines(parsePitch('C4'), 'treble')).toBe(-1)
    expect(ledgerLines(parsePitch('D4'), 'treble')).toBe(0)
    expect(ledgerLines(parsePitch('G5'), 'treble')).toBe(0)
    expect(ledgerLines(parsePitch('A5'), 'treble')).toBe(1)
    expect(ledgerLines(parsePitch('C4'), 'bass')).toBe(1)
    expect(ledgerLines(parsePitch('E2'), 'bass')).toBe(-1)
  })

  it('uses ottava for extreme notes', () => {
    expect(placeOnStaff(parsePitch('A6'), 'treble').ottava).toBe(0)
    const c8 = placeOnStaff(parsePitch('C8'), 'treble')
    expect(c8.ottava).toBe(2)
    expect(pitchId(c8.written)).toBe('C6')
    expect(placeOnStaff(parsePitch('A0'), 'bass').ottava).toBe(-1)
  })

  it('shifts groups as a whole', () => {
    const group = placeGroupOnStaff([parsePitch('A6'), parsePitch('C7')], 'treble')
    expect(group.ottava).toBe(1)
    expect(group.written.map(pitchId)).toEqual(['A5', 'C6'])
  })

  it('filters by ledger lines', () => {
    const range = { kind: 'ledger', ledgerLines: 1 } as const
    expect(isInRange(parsePitch('C4'), 'treble', range)).toBe(true)
    expect(isInRange(parsePitch('A3'), 'treble', range)).toBe(false)
  })

  it('assigns free key ranges only to sensible clefs', () => {
    const range = { kind: 'keys', low: 21, high: 108 } as const
    expect(isInRange(parsePitch('C2'), 'treble', range)).toBe(false)
    expect(isInRange(parsePitch('C2'), 'bass', range)).toBe(true)
    expect(isInRange(parsePitch('C7'), 'treble', range)).toBe(true)
    expect(isInRange(parsePitch('C7'), 'bass', range)).toBe(false)
  })
})

describe('printedAccidental', () => {
  it('prints only what the key signature does not say', () => {
    const d = parseKeyId('D:major')
    expect(printedAccidental(parsePitch('F#4'), d)).toBeNull()
    expect(printedAccidental(parsePitch('F4'), d)).toBe(0)
    expect(printedAccidental(parsePitch('G#4'), d)).toBe(1)
    expect(printedAccidental(parsePitch('Bb3'), parseKeyId('C:major'))).toBe(-1)
    expect(printedAccidental(parsePitch('Bb3'), parseKeyId('D:minor'))).toBeNull()
  })
})
