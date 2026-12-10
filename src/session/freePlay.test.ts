import { describe, expect, it } from 'vitest'
import { CHORD_WINDOW_MS, FreePlay, VISIBLE_COLUMNS } from './freePlay'
import { MAX_REPLAY_GAP_MS } from './answerRecording'

describe('FreePlay', () => {
  it('collects single notes as a running line', () => {
    const play = new FreePlay()
    play.press(60, 0, 90, true)
    play.release(60, 300)
    play.press(64, 500, 70, true)
    expect(play.columnsShown).toEqual([{ keys: [60] }, { keys: [64] }])
  })

  it('groups keys struck together into a chord', () => {
    const play = new FreePlay()
    play.press(67, 0, 80, true)
    play.press(60, 20, 80, true)
    play.press(64, CHORD_WINDOW_MS, 80, true)
    play.press(72, CHORD_WINDOW_MS + 200, 80, true)
    expect(play.columnsShown).toEqual([{ keys: [60, 64, 67] }, { keys: [72] }])
  })

  it('keeps fast notes of a melody apart', () => {
    const play = new FreePlay()
    play.press(60, 0, 80, true)
    play.release(60, 30)
    play.press(62, 50, 80, true)
    expect(play.columnsShown).toEqual([{ keys: [60] }, { keys: [62] }])
  })

  it('ends the old note when a held key is struck again', () => {
    const play = new FreePlay()
    play.press(66, 0, 80, true)
    play.press(66, 20, 80, true)
    play.release(66, 40)
    play.press(48, 60, 80, true)
    expect(play.columnsShown).toEqual([{ keys: [66] }, { keys: [66] }, { keys: [48] }])
  })

  it('never ends: old notes scroll away', () => {
    const play = new FreePlay()
    for (let i = 0; i < VISIBLE_COLUMNS + 4; i++) play.press(60 + i, i * 500, 80, true)
    const shown = play.columnsShown
    expect(shown).toHaveLength(VISIBLE_COLUMNS)
    expect(shown[0].keys).toEqual([64])
  })

  it('replays what is shown with its tempo and dynamics', () => {
    const play = new FreePlay()
    play.press(60, 1000, 100, true)
    play.release(60, 1400)
    play.press(62, 1500, undefined, false)
    play.release(62, 1700)
    // A long thinking pause is shortened.
    play.press(64, 1500 + 10_000, 60, true)
    expect(play.performance(20_000)).toEqual([
      { midi: 60, startMs: 0, durationMs: 400, velocity: 100 },
      { midi: 62, startMs: 500, durationMs: 200, velocity: 80 },
      { midi: 64, startMs: 500 + MAX_REPLAY_GAP_MS, durationMs: 3000, velocity: 60 },
    ])
  })

  it('starts over on request', () => {
    const play = new FreePlay()
    play.press(60, 0, 80, true)
    play.clear()
    expect(play.isEmpty).toBe(true)
    expect(play.performance(100)).toEqual([])
  })
})
