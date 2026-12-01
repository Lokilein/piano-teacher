import type { SightReadingSnapshot } from '@/session'
import { type EventMark, eventKey } from './renderPiece'

/**
 * Colours of the notes while playing: done notes green, notes that needed more
 * than one try red, the notes to play now blue (red right after a wrong key).
 * On the result page every note shows whether it was hit at once.
 */
export function pieceMarks(snapshot: SightReadingSnapshot): Record<string, EventMark> {
  const marks: Record<string, EventMark> = {}
  snapshot.steps.forEach((step, index) => {
    let mark: EventMark | null = null
    if (index < snapshot.current) mark = snapshot.stepErrors[index] > 0 ? 'error' : 'done'
    else if (index === snapshot.current) mark = snapshot.showingError ? 'error' : 'current'
    if (mark) for (const ref of step.events) marks[eventKey(ref.hand, ref.index)] = mark
  })
  return marks
}
