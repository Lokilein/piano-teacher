import { describe, expect, it } from 'vitest'
import type { SightReadingSnapshot } from '@/session'
import { beatPosition } from './beat'

// 60 BPM: one beat per second; 3/4, two measures; the count-in starts at 1000 ms.
const snapshot = (over: Partial<SightReadingSnapshot> = {}) =>
  ({
    mode: 'playThrough',
    phase: 'countIn',
    bpm: 60,
    countInAt: 1000,
    startAt: 4000,
    piece: { time: { beats: 3, beatValue: 4 }, measures: 2 },
    ...over,
  }) as unknown as SightReadingSnapshot

describe('beatPosition', () => {
  it('counts the count-in measure', () => {
    expect(beatPosition(snapshot(), 1000)).toEqual({ beat: 0, beatsPerMeasure: 3, countIn: true, progress: 0 })
    expect(beatPosition(snapshot(), 3500)).toEqual({ beat: 2, beatsPerMeasure: 3, countIn: true, progress: 0.5 })
  })

  it('keeps the beat through the piece', () => {
    const playing = snapshot({ phase: 'playing' })
    expect(beatPosition(playing, 4000)).toMatchObject({ beat: 0, countIn: false })
    expect(beatPosition(playing, 8250)).toMatchObject({ beat: 1, countIn: false })
  })

  it('shows nothing before the count-in, after the piece or in wait mode', () => {
    expect(beatPosition(snapshot(), 900)).toBeNull()
    expect(beatPosition(snapshot({ phase: 'playing' }), 10_000)).toBeNull()
    expect(beatPosition(snapshot({ mode: 'wait' }), 2000)).toBeNull()
    expect(beatPosition(snapshot({ phase: 'result' }), 2000)).toBeNull()
  })
})
