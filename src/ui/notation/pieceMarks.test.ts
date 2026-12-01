import { describe, expect, it } from 'vitest'
import type { Piece } from '@/exercises'
import { SightReadingSession } from '@/session'
import { TIME_SIGNATURES, parseKeyId } from '@/theory'
import { pieceMarks } from './pieceMarks'

const c = (octave: number) => ({ letter: 'C' as const, accidental: 0 as const, octave })

const piece: Piece = {
  key: parseKeyId('C:major'),
  time: TIME_SIGNATURES[0],
  measures: 1,
  harmony: [1],
  parts: [
    { hand: 'right', clef: 'treble', events: [{ tick: 0, duration: 4, pitches: [c(4)] }, { tick: 4, duration: 4, pitches: [c(5)] }] },
    { hand: 'left', clef: 'bass', events: [{ tick: 0, duration: 8, pitches: [c(3)] }] },
  ],
}

describe('pieceMarks', () => {
  it('colours done, current and wrong notes in both hands', () => {
    const session = new SightReadingSession({ generate: () => piece, now: () => 0 })
    expect(pieceMarks(session.snapshot)).toEqual({ 'right:0': 'current', 'left:0': 'current' })
    const press = (midi: number) => session.handleInput({ type: 'on', midi, time: 0, held: new Set([midi]) })
    press(62)
    expect(pieceMarks(session.snapshot)['right:0']).toBe('error')
    press(60)
    press(48)
    expect(pieceMarks(session.snapshot)).toEqual({ 'right:0': 'error', 'left:0': 'error', 'right:1': 'current' })
  })
})
