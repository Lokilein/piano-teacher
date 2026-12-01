import { type Pitch, type TimedNote, DEFAULT_VELOCITY, midiOf, tickMs } from '@/theory'
import type { Hand, Piece } from './piece'

/** Points to one note event of the piece, e.g. to colour it. */
export interface EventRef {
  hand: Hand
  index: number
}

/** Everything that starts at the same moment, in both hands – played together. */
export interface Step {
  tick: number
  pitches: Pitch[]
  /** Distinct keys; a key written in both hands is pressed once. */
  keys: number[]
  events: EventRef[]
}

export function pieceSteps(piece: Piece): Step[] {
  const byTick = new Map<number, Step>()
  for (const part of piece.parts) {
    part.events.forEach((event, index) => {
      if (event.pitches.length === 0) return
      const step = byTick.get(event.tick) ?? { tick: event.tick, pitches: [], keys: [], events: [] }
      step.pitches.push(...event.pitches)
      step.events.push({ hand: part.hand, index })
      byTick.set(event.tick, step)
    })
  }
  const steps = [...byTick.values()].sort((a, b) => a.tick - b.tick)
  for (const step of steps) step.keys = [...new Set(step.pitches.map(midiOf))].sort((a, b) => a - b)
  return steps
}

/** Slightly detached, so repeated notes are heard as separate notes. */
const NOTE_RATIO = 0.9

/** The piece as it should sound at a tempo in quarter notes per minute. */
export function piecePerformance(piece: Piece, bpm: number): TimedNote[] {
  const tick = tickMs(bpm)
  return piece.parts
    .flatMap((part) =>
      part.events.flatMap((event) =>
        event.pitches.map((p) => ({
          midi: midiOf(p),
          startMs: event.tick * tick,
          durationMs: event.duration * tick * NOTE_RATIO,
          velocity: DEFAULT_VELOCITY,
        })),
      ),
    )
    .sort((a, b) => a.startMs - b.startMs)
}
