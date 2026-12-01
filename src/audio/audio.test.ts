import { describe, expect, it } from 'vitest'
import { MIN_SCREEN_NOTE_MS, SAMPLE_KEYS, Sequencer, SoundOutput, nearestSample, sampleFileName, velocityGain, type NoteSink, type Timers } from './index'

/** Timers that run only when the test advances the clock. */
function fakeTimers() {
  let now = 0
  let nextId = 0
  const pending = new Map<number, { at: number; run: () => void }>()
  const timers: Timers = {
    set(run, ms) {
      pending.set(++nextId, { at: now + ms, run })
      return nextId
    },
    clear: (id) => pending.delete(id as number),
  }
  function advance(ms: number) {
    const target = now + ms
    for (;;) {
      const due = [...pending].filter(([, t]) => t.at <= target).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0]
      if (!due) break
      pending.delete(due[0])
      now = due[1].at
      due[1].run()
    }
    now = target
  }
  return { timers, advance, now: () => now }
}

function recordingSink() {
  const log: string[] = []
  const sink: NoteSink = { noteOn: (m, v) => log.push(`on ${m} ${v}`), noteOff: (m) => log.push(`off ${m}`) }
  return { sink, log }
}

describe('samples', () => {
  it('covers the piano every minor third from A0 to C8', () => {
    expect(SAMPLE_KEYS[0]).toBe(21)
    expect(SAMPLE_KEYS.at(-1)).toBe(108)
    expect(sampleFileName(21)).toBe('A0.mp3')
    expect(sampleFileName(63)).toBe('Ds4.mp3')
    expect(sampleFileName(108)).toBe('C8.mp3')
  })

  it('shifts each key from the nearest sample', () => {
    expect(nearestSample(60)).toBe(60)
    expect(nearestSample(61)).toBe(60)
    expect(nearestSample(62)).toBe(63)
    expect(nearestSample(22)).toBe(21)
  })

  it('makes louder velocities louder', () => {
    expect(velocityGain(127)).toBe(1)
    expect(velocityGain(40)).toBeLessThan(velocityGain(80))
  })
})

describe('Sequencer', () => {
  it('plays notes at their time and resolves at the end', async () => {
    const { timers, advance } = fakeTimers()
    const { sink, log } = recordingSink()
    const sequencer = new Sequencer(() => sink, timers)
    let done = false
    const finished = sequencer.play([
      { midi: 60, startMs: 0, durationMs: 100, velocity: 70 },
      { midi: 64, startMs: 100, durationMs: 100, velocity: 70 },
    ]).then(() => (done = true))
    advance(50)
    expect(log).toEqual(['on 60 70'])
    // At the same moment the release comes first.
    advance(60)
    expect(log).toEqual(['on 60 70', 'off 60', 'on 64 70'])
    expect(sequencer.isPlaying).toBe(true)
    advance(100)
    await finished
    expect(done).toBe(true)
    expect(sequencer.isPlaying).toBe(false)
  })

  it('releases sounding notes when stopped and plays nothing more', async () => {
    const { timers, advance } = fakeTimers()
    const { sink, log } = recordingSink()
    const sequencer = new Sequencer(() => sink, timers)
    const finished = sequencer.play([
      { midi: 60, startMs: 0, durationMs: 500, velocity: 70 },
      { midi: 64, startMs: 300, durationMs: 100, velocity: 70 },
    ])
    advance(10)
    sequencer.stop()
    advance(1000)
    await finished
    expect(log).toEqual(['on 60 70', 'off 60'])
  })
})

describe('SoundOutput', () => {
  it('uses the piano when connected, otherwise the speaker', () => {
    const speaker = recordingSink()
    const piano = recordingSink()
    const clock = fakeTimers()
    const output = new SoundOutput(speaker.sink, clock.timers, clock.now)
    output.keyDown(60, 80)
    output.setExternal(piano.sink)
    output.keyDown(62, 80)
    clock.advance(MIN_SCREEN_NOTE_MS)
    output.keyUp(62)
    expect(speaker.log).toEqual(['on 60 80'])
    expect(piano.log).toEqual(['on 62 80', 'off 62'])
    expect(output.usesPiano).toBe(true)
  })

  it('plays everything more quietly at a lower volume', async () => {
    const clock = fakeTimers()
    const { sink, log } = recordingSink()
    const output = new SoundOutput(sink, clock.timers, clock.now)
    output.setVolume(0.5)
    output.keyDown(60, 80)
    const done = output.play([{ midi: 64, startMs: 0, durationMs: 100, velocity: 100 }])
    clock.advance(100)
    await done
    expect(log).toContain('on 60 40')
    expect(log).toContain('on 64 50')
  })

  it('plays my own answer at its own volume, not at the app volume', async () => {
    const clock = fakeTimers()
    const { sink, log } = recordingSink()
    const output = new SoundOutput(sink, clock.timers, clock.now)
    output.setVolume(0.5)
    const done = output.play([{ midi: 64, startMs: 0, durationMs: 100, velocity: 100 }], 1)
    clock.advance(100)
    await done
    expect(log).toContain('on 64 100')
  })

  it('lets a quick tap on the screen ring for a moment, but not into the next press', () => {
    const clock = fakeTimers()
    const { sink, log } = recordingSink()
    const output = new SoundOutput(sink, clock.timers, clock.now)
    output.keyDown(60, 80)
    clock.advance(50)
    output.keyUp(60)
    expect(log).toEqual(['on 60 80'])
    clock.advance(MIN_SCREEN_NOTE_MS)
    expect(log).toEqual(['on 60 80', 'off 60'])
    output.keyDown(60, 80)
    output.keyUp(60)
    output.keyDown(60, 80) // pressed again while still ringing: released first
    expect(log.slice(2)).toEqual(['on 60 80', 'off 60', 'on 60 80'])
  })

  it('reports when it starts and stops playing', async () => {
    const { timers, advance } = fakeTimers()
    const output = new SoundOutput(recordingSink().sink, timers)
    const states: boolean[] = []
    output.onPlayingChange((playing) => states.push(playing))
    const done = output.play([{ midi: 60, startMs: 0, durationMs: 100, velocity: 80 }])
    advance(200)
    await done
    expect(states).toEqual([true, false])
  })

  it('cuts off a replay when an on-screen key is played', () => {
    const { timers, advance } = fakeTimers()
    const { sink, log } = recordingSink()
    const output = new SoundOutput(sink, timers)
    void output.play([{ midi: 60, startMs: 0, durationMs: 1000, velocity: 80 }])
    advance(10)
    output.keyDown(67, 80)
    expect(log).toEqual(['on 60 80', 'off 60', 'on 67 80'])
    expect(output.isPlaying).toBe(false)
  })
})
