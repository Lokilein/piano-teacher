import { describe, expect, it } from 'vitest'
import { delayed, performChord, performSteps, performanceLength, STEP_MS } from './performance'

describe('performance', () => {
  it('plays steps one after another, keys within a step together', () => {
    const notes = performSteps([[60], [62, 65]])
    expect(notes.map((n) => [n.midi, n.startMs])).toEqual([
      [60, 0],
      [62, STEP_MS],
      [65, STEP_MS],
    ])
  })

  it('breaks a chord upwards from the lowest note', () => {
    const notes = performChord([67, 60, 64], 'broken')
    expect(notes.map((n) => n.midi)).toEqual([60, 64, 67])
    expect(notes.map((n) => n.startMs)).toEqual([0, STEP_MS, 2 * STEP_MS])
    // All notes ring until the end, like with the pedal.
    expect(new Set(notes.map((n) => n.startMs + n.durationMs)).size).toBe(1)
  })

  it('plays a chord together, then broken', () => {
    const together = performChord([60, 64, 67], 'together')
    expect(together.every((n) => n.startMs === 0)).toBe(true)
    const both = performChord([60, 64, 67], 'togetherThenBroken')
    expect(both).toHaveLength(6)
    expect(both[3].startMs).toBeGreaterThan(performanceLength(together))
  })

  it('shifts a performance in time', () => {
    expect(delayed(performSteps([[60]]), 100)[0].startMs).toBe(100)
  })
})
