import { TICKS_PER_QUARTER, tickMs } from '@/theory'
import type { SightReadingSnapshot } from '@/session'

export interface BeatPosition {
  /** 0-based beat within the measure. */
  beat: number
  beatsPerMeasure: number
  /** The measure before the piece. */
  countIn: boolean
  /** 0 at the beat, towards 1 just before the next: lets the light fade like a click. */
  progress: number
}

/**
 * Where in the beat "Durchspielen" is right now – the visual metronome. Null
 * before the count-in, after the piece and in "Warten", which has no beat.
 */
export function beatPosition(s: SightReadingSnapshot, now: number): BeatPosition | null {
  if (s.mode !== 'playThrough' || s.countInAt === null || s.startAt === null) return null
  if (s.phase !== 'countIn' && s.phase !== 'playing') return null
  const beatMs = tickMs(s.bpm) * TICKS_PER_QUARTER
  const beatsPerMeasure = s.piece.time.beats
  const elapsed = (now - s.countInAt) / beatMs
  const total = beatsPerMeasure * (s.piece.measures + 1)
  if (elapsed < 0 || elapsed >= total) return null
  const index = Math.floor(elapsed)
  return { beat: index % beatsPerMeasure, beatsPerMeasure, countIn: now < s.startAt, progress: elapsed - index }
}
