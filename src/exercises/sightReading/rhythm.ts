import { DURATIONS, TICKS_PER_QUARTER, type TimeSignature, measureTicks } from '@/theory'
import type { Random } from '../types'
import type { RhythmLevel } from './piece'
import { type Weighted, pickWeighted } from './random'

/** One note or rest within a measure; `tick` counts from the start of the measure. */
export interface RhythmSlot {
  tick: number
  duration: number
  rest: boolean
}

/** The melody moves; the bass of the second hand prefers long notes and few rests. */
export type RhythmRole = 'melody' | 'bass'

interface Figure {
  durations: number[]
  rest?: boolean
}

const { sixteenth, eighth, dottedEighth, quarter, dottedQuarter, half, dottedHalf, whole } = DURATIONS

/**
 * Figures that may start at a position. Everything starts on a beat and never
 * crosses the middle of a 4/4 measure, so the beat stays visible in the notation
 * and no ties are needed.
 */
function figuresAt(tick: number, time: TimeSignature, level: RhythmLevel, role: RhythmRole): Weighted<Figure>[] {
  const length = measureTicks(time)
  const left = length - tick
  const bass = role === 'bass'
  const long = bass ? 3 : 1
  const short = bass ? 0.3 : 1
  const fits = (duration: number) => duration <= left
  // Halves start on beat 1 or 3 in 4/4, on beat 1 or 2 in 3/4 – never across the middle of the measure.
  const halfAllowed = fits(half) && (time.beats === 4 ? tick % half === 0 : true)
  const dottedQuarterAllowed = fits(dottedQuarter + eighth) && (time.beats === 4 ? tick % half === 0 : tick === 0)

  const options: Weighted<Figure>[] = [
    { value: { durations: [quarter] }, weight: 6 },
    { value: { durations: [quarter], rest: true }, weight: bass ? 0.5 : 1.5 },
  ]
  if (level >= 2) {
    options.push(
      { value: { durations: [half] }, weight: halfAllowed ? 3 * long : 0 },
      { value: { durations: [half], rest: true }, weight: halfAllowed ? 0.4 : 0 },
      { value: { durations: [dottedHalf] }, weight: time.beats === 3 && tick === 0 ? 2 * long : 0 },
      { value: { durations: [whole] }, weight: time.beats === 4 && tick === 0 ? 1.5 * long : 0 },
    )
  }
  if (level >= 3) {
    options.push(
      { value: { durations: [eighth, eighth] }, weight: 4 * short },
      { value: { durations: [dottedQuarter, eighth] }, weight: dottedQuarterAllowed ? 1.5 * short : 0 },
    )
  }
  if (level >= 4 && !bass) {
    options.push(
      { value: { durations: [sixteenth, sixteenth, sixteenth, sixteenth] }, weight: 2.5 },
      { value: { durations: [eighth, sixteenth, sixteenth] }, weight: 2 },
      { value: { durations: [sixteenth, sixteenth, eighth] }, weight: 2 },
      { value: { durations: [dottedEighth, sixteenth] }, weight: 1 },
    )
  }
  return options.filter((o) => fits(o.value.durations.reduce((a, b) => a + b, 0)))
}

export interface MeasureRole {
  role: RhythmRole
  /** The first measure starts with a note, so the start of the piece is clear. */
  first: boolean
  /** The last measure ends on a note of at least a quarter, so the piece comes to rest. */
  last: boolean
}

const MAX_TRIES = 50

/** Fills one measure with figures of the chosen level. */
export function generateMeasureRhythm(time: TimeSignature, level: RhythmLevel, position: MeasureRole, random: Random): RhythmSlot[] {
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const slots = fillMeasure(time, level, position.role, random)
    if (isAcceptable(slots, position)) return slots
  }
  // Practically unreachable, but a plain measure of quarters always fits.
  return Array.from({ length: time.beats }, (_, beat) => ({ tick: beat * TICKS_PER_QUARTER, duration: quarter, rest: false }))
}

function fillMeasure(time: TimeSignature, level: RhythmLevel, role: RhythmRole, random: Random): RhythmSlot[] {
  const slots: RhythmSlot[] = []
  let tick = 0
  while (tick < measureTicks(time)) {
    const figure = pickWeighted(figuresAt(tick, time, level, role), random)!
    for (const duration of figure.durations) {
      slots.push({ tick, duration, rest: figure.rest === true })
      tick += duration
    }
  }
  return slots
}

function isAcceptable(slots: RhythmSlot[], position: MeasureRole): boolean {
  if (slots.every((s) => s.rest)) return false
  if (position.first && slots[0].rest) return false
  const end = slots[slots.length - 1]
  if (position.last && (end.rest || end.duration < quarter)) return false
  return true
}
