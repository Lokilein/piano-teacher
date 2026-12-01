import { describe, expect, it } from 'vitest'
import { type Pitch, TIME_SIGNATURES, parseKeyId } from '@/theory'
import type { Piece } from './piece'
import { type PlayedNote, ratePerformance } from './rating'

const p = (letter: Pitch['letter'], octave: number): Pitch => ({ letter, accidental: 0, octave })

/** At 60 bpm a quarter lasts 1000 ms: C4 D4 E4 F4 on beats 1–4, plus C3 under beat 1. */
const piece: Piece = {
  key: parseKeyId('C:major'),
  time: TIME_SIGNATURES[2],
  measures: 1,
  harmony: [1],
  parts: [
    { hand: 'right', clef: 'treble', events: (['C', 'D', 'E', 'F'] as const).map((l, i) => ({ tick: i * 4, duration: 4, pitches: [p(l, 4)] })) },
    { hand: 'left', clef: 'bass', events: [{ tick: 0, duration: 16, pitches: [p('C', 3)] }] },
  ],
}

const note = (midi: number, on: number): PlayedNote => ({ midi, on, off: on + 900 })
const perfect = [note(60, 0), note(48, 10), note(62, 1000), note(64, 2000), note(65, 3000)]

describe('ratePerformance', () => {
  it('gives full marks for the right keys on the beat', () => {
    const rating = ratePerformance(piece, 60, perfect)
    expect(rating).toMatchObject({ noteAccuracy: 100, rhythmAccuracy: 100, hits: 5, missed: 0, extra: 0 })
    expect(rating.expected.every((e) => e.timing === 'onTime')).toBe(true)
  })

  it('forgives a constant small delay', () => {
    const late = perfect.map((n) => ({ ...n, on: n.on + 150 }))
    const rating = ratePerformance(piece, 60, late)
    expect(rating.rhythmAccuracy).toBe(100)
    expect(rating.offsetMs).toBe(150)
  })

  it('counts a wrong key as extra and the expected one as missed, without shifting the rest', () => {
    const played = [note(60, 0), note(48, 0), note(63, 1000), note(64, 2000), note(65, 3000)]
    const rating = ratePerformance(piece, 60, played)
    expect(rating).toMatchObject({ hits: 4, missed: 1, extra: 1, noteAccuracy: 67, rhythmAccuracy: 100 })
    expect(rating.played.find((n) => n.midi === 63)?.timing).toBe('extra')
    expect(rating.expected.find((n) => n.midi === 62)?.timing).toBeNull()
  })

  it('rates a note half a beat late with nothing and marks it late', () => {
    const played = [note(60, 0), note(48, 0), note(62, 1000), note(64, 2500), note(65, 3000)]
    const rating = ratePerformance(piece, 60, played)
    expect(rating.hits).toBe(5)
    expect(rating.rhythmAccuracy).toBe(80)
    expect(rating.expected.find((n) => n.midi === 64)?.timing).toBe('late')
  })

  it('does not count a key far away from its place', () => {
    const rating = ratePerformance(piece, 60, [note(60, 0), note(48, 0), note(65, 9000)])
    expect(rating.hits).toBe(2)
    expect(rating.extra).toBe(1)
  })

  it('handles nothing played', () => {
    expect(ratePerformance(piece, 60, [])).toMatchObject({ noteAccuracy: 0, rhythmAccuracy: null, missed: 5 })
  })
})
