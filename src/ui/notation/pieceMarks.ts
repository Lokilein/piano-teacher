import type { PerformanceRating } from '@/exercises'
import type { SightReadingSnapshot } from '@/session'
import { TICKS_PER_QUARTER, tickMs } from '@/theory'
import { type EventMark, eventKey } from './renderPiece'

/**
 * Colours of the notes. "Warten": done notes green, notes that needed more than
 * one try red, the notes to play now blue (red right after a wrong key).
 * "Durchspielen": a blue cursor follows the beat; on the result page green = on
 * time, orange = early or late, red = not played.
 * `now` (performance.now() base) moves the cursor while playing through.
 */
export function pieceMarks(snapshot: SightReadingSnapshot, now: number): Record<string, EventMark> {
  if (snapshot.mode === 'playThrough') {
    if (snapshot.result?.rating) return ratingMarks(snapshot.result.rating)
    return cursorMarks(snapshot, now)
  }
  const marks: Record<string, EventMark> = {}
  snapshot.steps.forEach((step, index) => {
    let mark: EventMark | null = null
    if (index < snapshot.current) mark = snapshot.stepErrors[index] > 0 ? 'error' : 'done'
    else if (index === snapshot.current) mark = snapshot.showingError ? 'error' : 'current'
    if (mark) for (const ref of step.events) marks[eventKey(ref.hand, ref.index)] = mark
  })
  return marks
}

function cursorMarks(snapshot: SightReadingSnapshot, now: number): Record<string, EventMark> {
  const elapsedTicks = snapshot.startAt === null ? -1 : (now - snapshot.startAt) / tickMs(snapshot.bpm)
  // Shortly before its time a note already lights up, so the eye is there in time.
  const lookAhead = TICKS_PER_QUARTER / 4
  const current = snapshot.steps.findLast((step) => step.tick <= elapsedTicks + lookAhead) ?? snapshot.steps[0]
  const marks: Record<string, EventMark> = {}
  for (const ref of current?.events ?? []) marks[eventKey(ref.hand, ref.index)] = 'current'
  return marks
}

function ratingMarks(rating: PerformanceRating): Record<string, EventMark> {
  const marks: Record<string, EventMark> = {}
  const rank: Record<EventMark, number> = { done: 0, current: 0, off: 1, error: 2 }
  for (const note of rating.expected) {
    const key = eventKey(note.event.hand, note.event.index)
    const mark: EventMark = note.timing === null ? 'error' : note.timing === 'onTime' ? 'done' : 'off'
    // A chord shows its worst note.
    if (!marks[key] || rank[mark] > rank[marks[key]]) marks[key] = mark
  }
  return marks
}
