import { describe, expect, it } from 'vitest'
import type { NoteInput, Piece } from '@/exercises'
import { type Pitch, TIME_SIGNATURES, parseKeyId } from '@/theory'
import { SightReadingSession } from './sightReadingSession'
import { RESULT_INPUT_DELAY_MS } from './practiceSession'

const p = (letter: Pitch['letter'], octave: number): Pitch => ({ letter, accidental: 0, octave })

/** C4 E4 G4 rest in 4/4. */
function piece(first: Pitch = p('C', 4)): Piece {
  return {
    key: parseKeyId('C:major'),
    time: TIME_SIGNATURES[2],
    measures: 1,
    harmony: [1],
    parts: [
      {
        hand: 'right',
        clef: 'treble',
        events: [
          { tick: 0, duration: 4, pitches: [first] },
          { tick: 4, duration: 4, pitches: [p('E', 4)] },
          { tick: 8, duration: 4, pitches: [p('G', 4)] },
          { tick: 12, duration: 4, pitches: [] },
        ],
      },
    ],
  }
}

function setup() {
  let time = 1000
  const pieces = [piece(), piece(p('D', 4))]
  let generated = 0
  const session = new SightReadingSession({ generate: () => pieces[generated++ % 2], now: () => time })
  const press = (midi: number, at = (time += 100)) => {
    time = at
    const input: NoteInput = { type: 'on', midi, time, held: new Set([midi]), velocity: 70, source: 'piano' }
    session.handleInput(input)
    session.handleInput({ ...input, type: 'off', time: time + 50, held: new Set() })
  }
  return { session, press, at: () => time }
}

describe('SightReadingSession (wait mode)', () => {
  it('moves on only with the right keys and counts wrong ones', () => {
    const { session, press } = setup()
    expect(session.snapshot.phase).toBe('reading')
    press(60)
    expect(session.snapshot.phase).toBe('playing')
    expect(session.snapshot.current).toBe(1)
    press(65)
    expect(session.snapshot.showingError).toBe(true)
    expect(session.snapshot.current).toBe(1)
    expect(session.snapshot.stepErrors).toEqual([0, 1, 0])
    press(64)
    expect(session.snapshot.showingError).toBe(false)
    press(67)
    const { phase, result } = session.snapshot
    expect(phase).toBe('result')
    expect(result).toEqual({ noteAccuracy: 75, errors: 1, expectedNotes: 3, timeMs: 300, hasOwnAnswer: true })
  })

  it('records the playing for "Meine Aufnahme"', () => {
    const { session, press } = setup()
    for (const midi of [60, 64, 67]) press(midi)
    expect(session.answerPerformance().map((n) => n.midi)).toEqual([60, 64, 67])
  })

  it('continues with any key after a short delay, and can repeat the same piece', () => {
    const { session, press, at } = setup()
    for (const midi of [60, 64, 67]) press(midi)
    press(30, at() + 10)
    expect(session.snapshot.phase).toBe('result')
    press(30, at() + RESULT_INPUT_DELAY_MS)
    expect(session.snapshot.phase).toBe('reading')
    expect(session.snapshot.pieceNumber).toBe(2)
    expect(session.snapshot.steps[0].keys).toEqual([62])
    session.repeat()
    expect(session.snapshot.steps[0].keys).toEqual([62])
    expect(session.snapshot.pieceNumber).toBe(3)
  })
})
