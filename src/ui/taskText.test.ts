import { describe, expect, it } from 'vitest'
import { formatChange, formatDay, formatSeconds, shortDay } from './format'
import { taskTitle } from './taskText'

describe('taskTitle', () => {
  it('names every kind of task in German', () => {
    expect(taskTitle('note:F#4:treble', 'german')).toBe('Fis4 · Violin')
    expect(taskTitle('note:Bb', 'german')).toBe('B (Name)')
    expect(taskTitle('note:B', 'german')).toBe('H (Name)')
    expect(taskTitle('scale:F#:minor', 'german')).toBe('fis-Moll')
    expect(taskTitle('chord:D:major:inv1', 'german')).toBe('D-Dur, 1. Umkehrung')
    expect(taskTitle('chord:D:major:inv1:F#3:bass', 'german')).toBe('D-Dur, 1. Umkehrung · ab Fis3 Bass')
    expect(taskTitle('interval:M3:up:E:mel', 'german')).toBe('Große Terz aufwärts von E')
    expect(taskTitle('interval:P5:down:E4:treble:harm', 'german')).toBe('Reine Quinte abwärts von E4 Violin, harmonisch')
  })

  it('marks ear-training tasks', () => {
    expect(taskTitle('ear:note:F#4', 'german')).toBe('Fis4 (Gehör)')
    expect(taskTitle('ear:note:B', 'german')).toBe('H (Gehör)')
    expect(taskTitle('ear:chord:D:major:inv1', 'german')).toBe('D-Dur, 1. Umkehrung (Gehör)')
    expect(taskTitle('ear:scale:F#:minor', 'german')).toBe('fis-Moll (Gehör)')
  })

  it('shows unknown IDs as they are', () => {
    expect(taskTitle('later:thing', 'german')).toBe('later:thing')
  })
})

describe('format', () => {
  it('formats times, changes and days', () => {
    expect(formatSeconds(1234)).toBe('1,23\u00a0s')
    expect(formatChange(-0.123)).toBe('−12 %')
    expect(formatChange(0.08)).toBe('+8 %')
    expect(formatChange(0.001)).toBe('±0 %')
    const now = new Date(2026, 10, 30, 12)
    expect(formatDay('2026-11-30', now)).toBe('Heute')
    expect(formatDay('2026-11-29', now)).toBe('Gestern')
    expect(formatDay('2026-11-02', now)).toBe('2.11.')
    expect(formatDay('2025-11-02', now)).toBe('2.11.2025')
    expect(shortDay('2026-11-02')).toBe('2.11.')
  })
})
