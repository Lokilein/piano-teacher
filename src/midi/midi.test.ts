import { describe, expect, it } from 'vitest'
import { type HeldKeyEvent, NoteInputHub, parseMidiMessage } from './index'

describe('parseMidiMessage', () => {
  it('reads note-on on any channel', () => {
    expect(parseMidiMessage(new Uint8Array([0x93, 60, 100]), 5)).toEqual({ type: 'on', midi: 60, time: 5 })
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
