import { describe, expect, it } from 'vitest'
import { ClockMeter, describeMidiMessage, hex } from './midiMonitor'

describe('describeMidiMessage', () => {
  it('names notes, controllers and system messages', () => {
    expect(describeMidiMessage([0x90, 60, 64])).toBe('Note an · Kanal 1 · Taste 60 · Stärke 64')
    expect(describeMidiMessage([0x91, 60, 0])).toBe('Note aus · Kanal 2 · Taste 60')
    expect(describeMidiMessage([0xb0, 64, 127])).toBe('Controller 64 (Sustain-Pedal) = 127 · Kanal 1')
    expect(describeMidiMessage([0xc0, 0])).toBe('Klangwechsel (Program Change) 1 · Kanal 1')
    expect(describeMidiMessage([0xf8])).toBe('Clock (Taktgeber)')
    expect(describeMidiMessage([0xfa])).toBe('Start')
    expect(describeMidiMessage([0xf0, 0x43, 0x10, 0xf7])).toBe('System Exclusive (4 Bytes)')
  })

  it('writes bytes as hex', () => {
    expect(hex([0xf0, 0x43, 0x7])).toBe('F0 43 07')
  })
})

describe('ClockMeter', () => {
  it('turns 24 pulses per quarter into a tempo', () => {
    const meter = new ClockMeter()
    // 120 BPM: a quarter lasts 500 ms, a pulse 500/24 ms.
    for (let i = 0; i <= 48; i++) meter.pulse((i * 500) / 24)
    expect(meter.bpm(1000)).toBe(120)
    expect(meter.pulses).toBe(49)
  })

  it('reports a stopped clock', () => {
    const meter = new ClockMeter()
    for (let i = 0; i < 10; i++) meter.pulse(i * 20)
    expect(meter.bpm(5000)).toBeNull()
  })
})
