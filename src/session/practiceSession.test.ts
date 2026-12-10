import { describe, expect, it } from 'vitest'
import { BASE_FILTERS, exerciseFor, notesExercise, type NoteInput, solutionKeys, tasksFor } from '@/exercises'
import type { AttemptRecord } from '@/storage'
import { midiOf } from '@/theory'
import { PracticeSession, RELEASE_WAIT_MS, RESULT_INPUT_DELAY_MS, SUCCESS_FEEDBACK_MS } from './practiceSession'

function setup(showResult = false) {
  let now = 1000
  const scheduled: { run: () => void; at: number }[] = []
  const recorded: AttemptRecord[] = []
  const tasks = notesExercise.generate({
    ...BASE_FILTERS,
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
    showResult,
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
    pressAt: (midi: number, time: number) => session.handleInput(press(midi, time)),
    releaseAt: (midi: number, time: number) => session.handleInput({ type: 'off', midi, time, held: new Set() }),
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
    expect(session.snapshot.phase).toBe('result')
    expect(session.snapshot.result).toMatchObject({ outcome: 'gaveUp', timeMs: null })
    expect(solutionKeys(session.snapshot.result!.solution)).toEqual([expected])
    expect(recorded[0]).toMatchObject({ gaveUp: true, timeMs: null })
    session.continue()
    expect(session.snapshot.phase).toBe('running')
  })

  it('records nothing for "Ungültig"', () => {
    const { session, recorded } = setup()
    session.skipInvalid()
    expect(session.snapshot.phase).toBe('result')
    expect(session.snapshot.result!.outcome).toBe('skipped')
    expect(recorded).toHaveLength(0)
  })
})

describe('PracticeSession with result page', () => {
  it('shows the result once the keys are released and continues with any key after a short delay', () => {
    const { session, recorded, target, pressAt, releaseAt, advance } = setup(true)
    const first = session.snapshot.task.id
    advance(1200)
    session.handleInput({ type: 'on', midi: target(), time: 2200, held: new Set([target()]) })
    // Solved and timed, but the page waits until the key is let go.
    expect(session.snapshot.phase).toBe('success')
    expect(recorded).toHaveLength(1)
    releaseAt(target(), 2200)
    expect(session.snapshot.phase).toBe('result')
    expect(session.snapshot.result).toMatchObject({ outcome: 'correct', timeMs: 1200, playedKeys: [target()] })
    expect(recorded).toHaveLength(1)

    pressAt(30, 2200 + RESULT_INPUT_DELAY_MS - 100) // too early: ignored
    expect(session.snapshot.phase).toBe('result')
    pressAt(30, 2200 + RESULT_INPUT_DELAY_MS)
    expect(session.snapshot.phase).toBe('running')
    expect(session.snapshot.task.id).not.toBe(first)
    expect(recorded).toHaveLength(1)
  })

  it('shows the result after a while even if a release gets lost', () => {
    const { session, target, press, advance } = setup(true)
    press(target())
    expect(session.snapshot.phase).toBe('success')
    advance(RELEASE_WAIT_MS)
    expect(session.snapshot.phase).toBe('result')
  })

  it('continues with the button as well', () => {
    const { session } = setup(true)
    session.giveUp()
    session.continue()
    expect(session.snapshot.phase).toBe('running')
  })

  it('does not let the key that continued count for the next task', async () => {
    const { chordsExercise } = await import('@/exercises')
    let now = 0
    const tasks = chordsExercise.generate({ ...BASE_FILTERS, keys: { kind: 'single', keyId: 'C:major' }, prompt: 'name', inversions: [0] })
    const session = new PracticeSession({
      tasks,
      exerciseFor: (task) => exerciseFor(task.category),
      selection: 'random',
      history: [],
      record: () => {},
      now: () => now,
      schedule: () => {},
      random: Math.random,
    })
    const held = new Set<number>()
    const on = (midi: number, time: number) => {
      held.add(midi)
      session.handleInput({ type: 'on', midi, time, held: new Set(held) })
    }
    session.giveUp()
    now = 1000
    on(30, 2000) // continue key, kept held
    expect(session.snapshot.phase).toBe('running')
    on(60, 2100)
    on(64, 2200)
    on(67, 2300)
    expect(session.snapshot.phase).toBe('success')
    for (const midi of [60, 64, 67]) {
      held.delete(midi)
      session.handleInput({ type: 'off', midi, time: 2500, held: new Set(held) })
    }
    // The continue key is still down, but it does not belong to this task.
    expect(session.snapshot.phase).toBe('result')
    expect(session.snapshot.errors).toBe(0)
  })

  it('does not count releasing the key that continued as an error for a chord', async () => {
    const { chordsExercise } = await import('@/exercises')
    let now = 0
    const tasks = chordsExercise.generate({ ...BASE_FILTERS, keys: { kind: 'single', keyId: 'C:major' }, prompt: 'name', inversions: [0] })
    const session = new PracticeSession({
      tasks,
      exerciseFor: (task) => exerciseFor(task.category),
      selection: 'random',
      history: [],
      record: () => {},
      now: () => now,
      schedule: () => {},
      random: Math.random,
    })
    const held = new Set<number>()
    const on = (midi: number, time: number) => {
      held.add(midi)
      session.handleInput({ type: 'on', midi, time, held: new Set(held) })
    }
    const off = (midi: number, time: number) => {
      held.delete(midi)
      session.handleInput({ type: 'off', midi, time, held: new Set(held) })
    }
    session.giveUp()
    now = 1000
    on(30, 2000) // any key continues …
    off(30, 2150) // … and is let go in the next task
    expect(session.snapshot.phase).toBe('running')
    expect(session.snapshot.errors).toBe(0)
    expect(session.snapshot.showingError).toBe(false)
  })
})

describe('inOctaveOf', () => {
  it('shows a name task in the octave that was played', async () => {
    const { inOctaveOf } = await import('./practiceSession')
    const { parsePitch, pitchId, C_MAJOR } = await import('@/theory')
    const solution = { label: { kind: 'scale' as const, key: C_MAJOR }, chords: [[parsePitch('C4')], [parsePitch('E4')]], key: C_MAJOR }
    expect(inOctaveOf(solution, [36, 40]).chords.flat().map(pitchId)).toEqual(['C2', 'E2'])
    expect(inOctaveOf(solution, [36, 41]).chords.flat().map(pitchId)).toEqual(['C4', 'E4'])
  })
})

describe('PracticeSession with scales', () => {
  it('keeps timing from the display across failed runs, because finding the scale is what counts', async () => {
    const { scalesExercise } = await import('@/exercises')
    let now = 0
    const recorded: AttemptRecord[] = []
    const tasks = scalesExercise.generate({ ...BASE_FILTERS, keys: { kind: 'single', keyId: 'C:major' }, modes: ['major'] })
    const session = new PracticeSession({
      tasks,
      exerciseFor: (task) => exerciseFor(task.category),
      selection: 'random',
      history: [],
      record: (a) => void recorded.push(a),
      now: () => now,
      schedule: () => {},
      random: Math.random,
    })
    const press = (midi: number, time: number) => session.handleInput({ type: 'on', midi, time, held: new Set([midi]) })

    press(60, 1000)
    press(62, 1500)
    expect(session.snapshot.progress).toMatchObject({ done: 2, total: 8 })
    press(63, 2000) // wrong note: the run restarts, the clock does not
    expect(session.snapshot.progress).toMatchObject({ done: 0, total: 8 })
    ;[60, 62, 64, 65, 67, 69, 71, 72].forEach((midi, i) => press(midi, 3000 + i * 100))
    expect(recorded[0]).toMatchObject({ taskId: 'scale:C:major', errors: 1, timeMs: 3700 })
  })
})

describe('PracticeSession – replay of my answer', () => {
  const fromPiano = (type: 'on' | 'off', midi: number, time: number): NoteInput => ({
    type,
    midi,
    time,
    held: new Set(type === 'on' ? [midi] : []),
    velocity: 64,
    source: 'piano',
  })

  it('offers the last run played on the piano, including the release after success', () => {
    const { session, target, advance } = setup(true)
    advance(100)
    session.handleInput(fromPiano('on', target() + 1, 1100))
    session.handleInput(fromPiano('off', target() + 1, 1150))
    session.handleInput(fromPiano('on', target(), 1200))
    session.handleInput(fromPiano('off', target(), 1500))
    expect(session.snapshot.result?.hasOwnAnswer).toBe(true)
    expect(session.answerPerformance()).toEqual([{ midi: target(), startMs: 0, durationMs: 300, velocity: 64 }])
  })

  it('has no own answer for on-screen clicks or when given up without playing', () => {
    const { session, target, press, releaseAt } = setup(true)
    press(target())
    releaseAt(target(), 1000)
    expect(session.snapshot.result?.hasOwnAnswer).toBe(false)
    session.continue()
    session.giveUp()
    expect(session.snapshot.result?.hasOwnAnswer).toBe(false)
    expect(session.answerPerformance()).toEqual([])
  })
})

describe('PracticeSession – ear training', () => {
  function earSetup() {
    let now = 1000
    const recorded: AttemptRecord[] = []
    const tasks = notesExercise.generate({ ...BASE_FILTERS, prompt: 'ear', earOctave: 'exact', keys: { kind: 'single', keyId: 'C:major' }, clef: 'treble' })
    const session = new PracticeSession({
      tasks,
      exerciseFor: (task) => exerciseFor(task.category),
      selection: 'random',
      history: [],
      record: (a) => void recorded.push(a),
      now: () => now,
      schedule: () => {},
      random: Math.random,
      showResult: true,
    })
    const heard = () => {
      const prompt = session.snapshot.prompt
      if (prompt.kind !== 'listen') throw new Error('expected a listen prompt')
      return midiOf(prompt.steps[0][0])
    }
    // A short tap: pressed and released.
    const press = (midi: number) => {
      now += 500
      session.handleInput({ type: 'on', midi, time: now, held: new Set([midi]) })
      session.handleInput({ type: 'off', midi, time: now + 100, held: new Set() })
    }
    return { session, recorded, heard, press }
  }

  it('asks to listen again after every mistake', () => {
    const { session, heard, press } = earSetup()
    expect(session.snapshot.listenAgain).toBe(0)
    press(heard() + 1)
    press(heard() + 2)
    expect(session.snapshot.listenAgain).toBe(2)
    expect(session.snapshot.errors).toBe(2)
  })

  it('records right or wrong without a time', () => {
    const { session, recorded, heard, press } = earSetup()
    press(heard() + 1)
    press(heard())
    expect(recorded[0]).toMatchObject({ timeMs: null, errors: 1, gaveUp: false })
    expect(recorded[0].taskId.startsWith('ear:note:')).toBe(true)
    expect(session.snapshot.result).toMatchObject({ outcome: 'correct', ear: true, errors: 1, timeMs: null })
    expect(session.snapshot.lastTimeMs).toBeNull()
  })

  it('does not ask to listen again for reading tasks', () => {
    const { session, target, press } = setup()
    press(target() + 1)
    expect(session.snapshot.listenAgain).toBe(0)
  })
})

describe('PracticeSession – naming without the piano', () => {
  function namingSetup() {
    let now = 1000
    const recorded: AttemptRecord[] = []
    const tasks = tasksFor('notes', {
      ...BASE_FILTERS,
      answer: 'name',
      keys: { kind: 'single', keyId: 'G:major' },
      clef: 'treble',
      range: { kind: 'keys', low: 66, high: 67 },
    })
    const session = new PracticeSession({
      tasks,
      exerciseFor: (task) => exerciseFor(task.category),
      selection: 'random',
      history: [],
      record: (a) => void recorded.push(a),
      now: () => now,
      schedule: () => undefined,
      random: Math.random,
      showResult: true,
    })
    const expected = () => {
      const question = session.snapshot.question
      if (question?.kind !== 'note') throw new Error('expected a note question')
      return question.expected
    }
    return { session, recorded, expected, advance: (ms: number) => (now += ms) }
  }

  it('asks the name and measures the time until the right answer', () => {
    const { session, recorded, expected, advance } = namingSetup()
    expect(session.snapshot.task.id.startsWith('name:note:')).toBe(true)
    advance(800)
    session.answer({ kind: 'note', pitchClass: { letter: 'C', accidental: 0 } })
    expect(session.snapshot).toMatchObject({ errors: 1, showingError: true, phase: 'running' })
    advance(400)
    session.answer({ kind: 'note', pitchClass: expected() })
    expect(session.snapshot.phase).toBe('result')
    expect(recorded[0]).toMatchObject({ timeMs: 1200, errors: 1, gaveUp: false })
  })

  it('ignores piano keys while naming, but a key still continues on the result page', () => {
    const { session, recorded, expected, advance } = namingSetup()
    session.handleInput({ type: 'on', midi: 60, time: 1000, held: new Set([60]) })
    expect(session.snapshot.errors).toBe(0)
    session.answer({ kind: 'note', pitchClass: expected() })
    advance(RESULT_INPUT_DELAY_MS)
    const first = session.snapshot.task.id
    session.handleInput({ type: 'on', midi: 60, time: 1000 + RESULT_INPUT_DELAY_MS, held: new Set([60]) })
    expect(session.snapshot.phase).toBe('running')
    expect(session.snapshot.task.id).not.toBe(first)
    expect(recorded).toHaveLength(1)
  })
})
