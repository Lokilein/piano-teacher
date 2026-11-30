import { describe, expect, it } from 'vitest'
import { type HeldKeyEvent, ECHO_WINDOW_MS, EchoGuard, MidiNoteOutput, NoteInputHub, parseMidiMessage } from './index'

describe('parseMidiMessage', () => {
  it('reads note-on on any channel', () => {
    expect(parseMidiMessage(new Uint8Array([0x93, 60, 100]), 5)).toEqual({ type: 'on', midi: 60, time: 5, velocity: 100, source: 'piano' })
  })

  it('treats note-on with velocity 0 as note-off', () => {
    expect(parseMidiMessage(new Uint8Array([0x90, 60, 0]), 5)?.type).toBe('off')
    expect(parseMidiMessage(new Uint8Array([0x80, 60, 40]), 5)?.type).toBe('off')
  })

  it('ignores other messages such as the sustain pedal', () => {
    expect(parseMidiMessage(new Uint8Array([0xb0, 64, 127]), 5)).toBeNull()
    expect(parseMidiMessage(new Uint8Array([0xfe]), 5)).toBeNull()
  })
})

describe('NoteInputHub', () => {
  it('tracks held keys and reports them with every event', () => {
    const hub = new NoteInputHub()
    const events: HeldKeyEvent[] = []
    hub.subscribe((e) => events.push(e))
    hub.push({ type: 'on', midi: 60, time: 1 })
    hub.push({ type: 'on', midi: 64, time: 2 })
    hub.push({ type: 'off', midi: 60, time: 3 })
    expect(events.map((e) => [...e.held])).toEqual([[60], [60, 64], [64]])
  })

  it('ignores note-off for keys that are not held', () => {
    const hub = new NoteInputHub()
    const events: HeldKeyEvent[] = []
    hub.subscribe((e) => events.push(e))
    hub.push({ type: 'off', midi: 60, time: 1 })
    expect(events).toHaveLength(0)
  })

  it('releases all keys at once', () => {
    const hub = new NoteInputHub()
    hub.push({ type: 'on', midi: 60, time: 1 })
    hub.push({ type: 'on', midi: 62, time: 1 })
    hub.releaseAll(2)
    expect(hub.held.size).toBe(0)
  })

  it('stops notifying after unsubscribe', () => {
    const hub = new NoteInputHub()
    let count = 0
    const unsubscribe = hub.subscribe(() => count++)
    unsubscribe()
    hub.push({ type: 'on', midi: 60, time: 1 })
    expect(count).toBe(0)
  })
})

describe('MIDI-Out', () => {
  it('sends note-on and note-off to the piano', () => {
    const sent: number[][] = []
    const output = new MidiNoteOutput({ send: (data) => sent.push(data) }, new EchoGuard(), () => 0)
    output.noteOn(60, 200)
    output.noteOff(60)
    expect(sent).toEqual([
      [0x90, 60, 127],
      [0x80, 60, 0],
    ])
  })

  it('ignores the echo of a note the app just played, and its release', () => {
    const guard = new EchoGuard()
    const output = new MidiNoteOutput({ send: () => {} }, guard, () => 1000)
    output.noteOn(60, 80)
    expect(guard.isEcho({ type: 'on', midi: 60, time: 1005, velocity: 80 })).toBe(true)
    expect(guard.isEcho({ type: 'off', midi: 60, time: 1300 })).toBe(true)
    // The echo is consumed: the same key afterwards is a real press and release.
    expect(guard.isEcho({ type: 'on', midi: 60, time: 1010, velocity: 80 })).toBe(false)
    expect(guard.isEcho({ type: 'off', midi: 60, time: 1400 })).toBe(false)
  })

  it('lets real key presses through even right after the app played the same key', () => {
    const guard = new EchoGuard()
    const output = new MidiNoteOutput({ send: () => {} }, guard, () => 1000)
    output.noteOn(60, 80)
    output.noteOn(62, 80)
    expect(guard.isEcho({ type: 'on', midi: 60, time: 1005, velocity: 57 })).toBe(false)
    expect(guard.isEcho({ type: 'on', midi: 62, time: 1000 + ECHO_WINDOW_MS + 1, velocity: 80 })).toBe(false)
    expect(guard.isEcho({ type: 'off', midi: 64, time: 1001 })).toBe(false)
  })

  it('survives a pulled cable', () => {
    const output = new MidiNoteOutput({ send: () => { throw new Error('disconnected') } }, new EchoGuard())
    expect(() => output.noteOn(60, 80)).not.toThrow()
  })
})
