import { describe, expect, it } from 'vitest'
import { AnswerRecording, MAX_REPLAY_GAP_MS, MAX_REPLAY_NOTE_MS } from './answerRecording'

describe('AnswerRecording', () => {
  it('replays the piano keys with their timing and velocity', () => {
    const r = new AnswerRecording()
    r.press(60, 1000, 70, true)
    r.release(60, 1300)
    r.press(62, 1400, 90, true)
    r.release(62, 1600)
    expect(r.hasPianoAnswer).toBe(true)
    expect(r.performance(2000)).toEqual([
      { midi: 60, startMs: 0, durationMs: 300, velocity: 70 },
      { midi: 62, startMs: 400, durationMs: 200, velocity: 90 },
    ])
  })

  it('keeps only the last run after a mistake', () => {
    const r = new AnswerRecording()
    r.press(60, 0, 80, true)
    r.release(60, 100)
    r.press(61, 200, 80, true) // wrong
    r.restartRun(true, false)
    r.release(61, 300)
    r.press(60, 400, 80, true)
    r.release(60, 500)
    expect(r.performance(1000).map((n) => [n.midi, n.startMs])).toEqual([[60, 0]])
  })

  it('starts the new run with the wrong key when that key is a valid start', () => {
    const r = new AnswerRecording()
    r.press(60, 0, 80, true)
    r.release(60, 150)
    r.press(72, 200, 80, true) // C5: wrong as second note, but a new C major scale starts
    r.restartRun(true, true)
    expect(r.performance(1000).map((n) => n.midi)).toEqual([72])
  })

  it('keeps chord keys that are still held when the chord is corrected', () => {
    const r = new AnswerRecording()
    r.press(60, 0, 80, true)
    r.press(64, 10, 80, true)
    r.press(69, 20, 80, true) // A instead of G
    r.restartRun(true, false)
    r.release(69, 300)
    r.press(67, 400, 80, true)
    r.finish(400)
    r.release(60, 900)
    r.release(64, 900)
    r.release(67, 900)
    expect(r.performance(1000).map((n) => n.midi).sort()).toEqual([60, 64, 67])
  })

  it('drops keys released before the corrected run was finished', () => {
    const r = new AnswerRecording()
    r.press(60, 0, 80, true) // held legato into the wrong note
    r.press(63, 100, 80, true)
    r.restartRun(true, false)
    r.release(60, 150)
    r.release(63, 200)
    r.press(62, 300, 80, true)
    r.finish(300)
    expect(r.performance(1000).map((n) => n.midi)).toEqual([62])
  })

  it('shortens long thinking pauses and endless notes', () => {
    const r = new AnswerRecording()
    r.press(60, 0, 80, true)
    r.release(60, 100)
    r.press(62, 10_000, 80, true)
    const notes = r.performance(20_000)
    expect(notes[1].startMs).toBe(MAX_REPLAY_GAP_MS)
    expect(notes[1].durationMs).toBe(MAX_REPLAY_NOTE_MS)
  })

  it('has no piano answer for on-screen clicks', () => {
    const r = new AnswerRecording()
    r.press(60, 0, undefined, false)
    expect(r.hasPianoAnswer).toBe(false)
    expect(new AnswerRecording().hasPianoAnswer).toBe(false)
  })
})
