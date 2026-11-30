import { describe, expect, it } from 'vitest'
import { exerciseFor, notesExercise, type NoteInput } from '@/exercises'
import type { AttemptRecord } from '@/storage'
import { midiOf } from '@/theory'
import { PracticeSession, SUCCESS_FEEDBACK_MS } from './practiceSession'

function setup() {
  let now = 1000
  const scheduled: { run: () => void; at: number }[] = []
  const recorded: AttemptRecord[] = []
  const tasks = notesExercise.generate({
    keys: { kind: 'single', keyId: 'C:major' },
    clef: 'treble',
    range: { kind: 'ledger', ledgerLines: 1 },
    prompt: 'staff',
    selection: 'random',
  })
  const session = new PracticeSession({
    tasks,
    exerciseFor: (task) => exerciseFor(task.category),
    selection: 'random',
    history: [],
    record: (a) => void recorded.push(a),
    now: () => now,
    schedule: (run, ms) => void scheduled.push({ run, at: now + ms }),
    random: Math.random,
  })
  const target = () => {
    const task = session.snapshot.task as ReturnType<typeof notesExercise.generate>[number]
    if (task.kind !== 'staff') throw new Error('expected staff task')
    return midiOf(task.pitch)
  }
  const press = (midi: number, time = now): NoteInput => ({ type: 'on', midi, time, held: new Set([midi]) })
  return {
    session,
    recorded,
    target,
    press: (midi: number) => session.handleInput(press(midi)),
    advance: (ms: number) => {
      now += ms
      for (const s of scheduled.splice(0).filter((s) => s.at <= now)) s.run()
    },
  }
}

describe('PracticeSession', () => {
  it('measures the time until the correct key and moves on after a short success phase', () => {
    const { session, recorded, target, press, advance } = setup()
    const first = session.snapshot.task.id
    advance(1500)
    press(target())
    expect(session.snapshot.phase).toBe('success')
    expect(recorded[0]).toMatchObject({ taskId: first, timeMs: 1500, errors: 0, gaveUp: false, selection: 'random' })
    advance(SUCCESS_FEEDBACK_MS)
    expect(session.snapshot.phase).toBe('running')
    expect(session.snapshot.task.id).not.toBe(first)
    expect(session.snapshot.completed).toBe(1)
  })

  it('counts wrong keys as errors while the clock keeps running', () => {
    const { session, recorded, target, press, advance } = setup()
    press(target() + 1)
    expect(session.snapshot.showingError).toBe(true)
    expect(session.snapshot.errors).toBe(1)
    advance(800)
    press(target())
    expect(recorded[0]).toMatchObject({ errors: 1, timeMs: 800 })
  })

  it('excludes pauses from the measured time and ignores input while paused', () => {
    const { session, recorded, target, press, advance } = setup()
    advance(500)
    session.pause()
    advance(10_000)
    press(target())
    expect(recorded).toHaveLength(0)
    session.resume()
    advance(300)
    press(target())
    expect(recorded[0].timeMs).toBe(800)
  })

  it('records "Weiß ich nicht" as a failed attempt and shows the solution', () => {
    const { session, recorded, target } = setup()
    const expected = target()
    session.giveUp()
    expect(session.snapshot.phase).toBe('solution')
    expect(session.snapshot.solution!.midi).toEqual([expected])
    expect(recorded[0]).toMatchObject({ gaveUp: true, timeMs: null })
    session.continue()
    expect(session.snapshot.phase).toBe('running')
  })

  it('records nothing for "Ungültig"', () => {
    const { session, recorded } = setup()
    session.skipInvalid()
    expect(session.snapshot.phase).toBe('solution')
    expect(recorded).toHaveLength(0)
  })
})
