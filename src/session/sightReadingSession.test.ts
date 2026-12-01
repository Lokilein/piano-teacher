import { describe, expect, it } from 'vitest'
import type { NoteInput, Piece } from '@/exercises'
import { type Pitch, TIME_SIGNATURES, parseKeyId } from '@/theory'
import { COUNT_IN_LEAD_MS, type PieceOutcome, SightReadingSession } from './sightReadingSession'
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
  const recorded: PieceOutcome[] = []
  const session = new SightReadingSession({
    record: (outcome) => recorded.push(outcome),
    generate: () => pieces[generated++ % 2],
    now: () => time,
    mode: 'wait',
    bpm: 60,
    schedule: () => () => {},
  })
  const press = (midi: number, at = (time += 100)) => {
    time = at
    const input: NoteInput = { type: 'on', midi, time, held: new Set([midi]), velocity: 70, source: 'piano' }
    session.handleInput(input)
    session.handleInput({ ...input, type: 'off', time: time + 50, held: new Set() })
  }
  return { session, press, at: () => time, recorded }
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
    expect(result).toMatchObject({ noteAccuracy: 75, rhythmAccuracy: null, errors: 1, expectedNotes: 3, timeMs: 300, hasOwnAnswer: true })
  })

  it('stores every finished piece with its score, marking repeats', () => {
    const { session, press, recorded } = setup()
    for (const midi of [60, 64, 67]) press(midi)
    session.repeat()
    for (const midi of [60, 64, 67]) press(midi)
    expect(recorded.map((r) => [r.result.score, r.repeat, r.mode])).toEqual([
      [100, false, 'wait'],
      [100, true, 'wait'],
    ])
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

/** A fake clock: timers fire when the time is advanced past them. */
function playThroughSetup() {
  let time = 0
  let timers: { at: number; callback: () => void; cancelled: boolean }[] = []
  const session = new SightReadingSession({
    generate: () => piece(),
    now: () => time,
    mode: 'playThrough',
    bpm: 60,
    schedule: (callback, ms) => {
      const timer = { at: time + ms, callback, cancelled: false }
      timers.push(timer)
      return () => (timer.cancelled = true)
    },
  })
  const advance = (to: number) => {
    time = to
    const due = timers.filter((t) => !t.cancelled && t.at <= to)
    timers = timers.filter((t) => !due.includes(t))
    due.forEach((t) => t.callback())
  }
  const press = (midi: number, at: number) => {
    advance(at)
    session.handleInput({ type: 'on', midi, time: at, held: new Set([midi]), velocity: 70, source: 'piano' })
    session.handleInput({ type: 'off', midi, time: at + 500, held: new Set() })
  }
  return { session, press, advance }
}

describe('SightReadingSession (play-through mode)', () => {
  // 4/4 at 60 bpm: the count-in takes 4 s, the piece starts after it.
  const start = COUNT_IN_LEAD_MS + 4000

  it('starts the count-in with a key that does not count', () => {
    const { session, press, advance } = playThroughSetup()
    press(60, 0)
    expect(session.snapshot.phase).toBe('countIn')
    expect(session.snapshot.startAt).toBe(start)
    advance(start)
    expect(session.snapshot.phase).toBe('playing')
  })

  it('rates notes and rhythm when the piece is over, and can be repeated', () => {
    const { session, press, advance } = playThroughSetup()
    session.begin()
    press(60, start)
    press(64, start + 1000)
    press(65, start + 2000)
    advance(start + 5000)
    const result = session.snapshot.result!
    expect(session.snapshot.phase).toBe('result')
    expect(result).toMatchObject({ score: 75, noteAccuracy: 50, rhythmAccuracy: 100, errors: 1, missed: 1, expectedNotes: 3 })
    session.repeat()
    expect(session.snapshot.phase).toBe('reading')
    expect(session.snapshot.result).toBeNull()
    session.begin()
    advance(start + 20_000)
    expect(session.snapshot.result?.missed).toBe(3)
  })

  it('cancels the running count-in when repeated', () => {
    const { session, advance } = playThroughSetup()
    session.begin()
    session.repeat()
    advance(60_000)
    expect(session.snapshot.phase).toBe('reading')
  })
})
