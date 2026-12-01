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
    const session = new SightReadingSession({ generate: () => piece, now: () => 0, mode: 'wait', bpm: 60, schedule: () => () => {} })
    expect(pieceMarks(session.snapshot, 0)).toEqual({ 'right:0': 'current', 'left:0': 'current' })
    const press = (midi: number) => session.handleInput({ type: 'on', midi, time: 0, held: new Set([midi]) })
    press(62)
    expect(pieceMarks(session.snapshot, 0)['right:0']).toBe('error')
    press(60)
    press(48)
    expect(pieceMarks(session.snapshot, 0)).toEqual({ 'right:0': 'error', 'left:0': 'error', 'right:1': 'current' })
  })
})

describe('pieceMarks while playing through', () => {
  it('moves a cursor with the beat and shows the rating afterwards', () => {
    let time = 0
    let finish: () => void = () => {}
    const session = new SightReadingSession({
      generate: () => piece,
      now: () => time,
      mode: 'playThrough',
      bpm: 60,
      schedule: (callback, ms) => {
        if (ms > 5000) finish = callback
        return () => {}
      },
    })
    session.begin()
    const start = session.snapshot.startAt!
    expect(pieceMarks(session.snapshot, start - 2000)).toEqual({ 'right:0': 'current', 'left:0': 'current' })
    expect(pieceMarks(session.snapshot, start + 1000)).toEqual({ 'right:1': 'current' })
    const press = (midi: number, at: number) => session.handleInput({ type: 'on', midi, time: at, held: new Set([midi]) })
    press(60, start)
    press(48, start + 20)
    press(72, start + 1400)
    time = start + 3000
    finish()
    expect(pieceMarks(session.snapshot, time)).toEqual({ 'right:0': 'done', 'left:0': 'done', 'right:1': 'off' })
    session.repeat()
    session.begin()
    finish()
    expect(pieceMarks(session.snapshot, time)).toEqual({ 'right:0': 'error', 'left:0': 'error', 'right:1': 'error' })
  })
})
