import type { TimedNote } from '@/theory'
import { FALLBACK_VELOCITY, type RecordedNote, toPerformance } from './answerRecording'

/**
 * Keys struck within this time count as one chord, as fingers never land exactly
 * together; but only while the earlier keys are still held, so fast notes of a
 * melody stay apart.
 */
export const CHORD_WINDOW_MS = 80
/** Columns kept on the staff; older ones scroll away, so playing can go on forever. */
export const VISIBLE_COLUMNS = 16

/** One moment on the staff: a single note or a chord. */
export interface PlayedColumn {
  /** Ascending key numbers. */
  keys: number[]
}

interface Column {
  at: number
  notes: RecordedNote[]
}

/**
 * Free playing without a task: collects what is played as a running line of notes
 * and chords, and can replay what is visible. There is no end and no rating.
 */
export class FreePlay {
  private columns: Column[] = []

  press(midi: number, time: number, velocity: number | undefined, fromPiano: boolean): void {
    // Striking a key that still counts as held (e.g. after a missed note-off) ends its old note.
    this.release(midi, time)
    const note: RecordedNote = { midi, velocity: velocity ?? FALLBACK_VELOCITY, on: time, off: null, fromPiano }
    const last = this.columns.at(-1)
    if (last && time - last.at <= CHORD_WINDOW_MS && last.notes.some((n) => n.off === null)) {
      last.notes.push(note)
    } else {
      this.columns.push({ at: time, notes: [note] })
      if (this.columns.length > VISIBLE_COLUMNS) this.columns.shift()
    }
  }

  release(midi: number, time: number): void {
    for (let i = this.columns.length - 1; i >= 0; i--) {
      const open = this.columns[i].notes.findLast((n) => n.midi === midi && n.off === null)
      if (open) {
        open.off = time
        return
      }
    }
  }

  get columnsShown(): PlayedColumn[] {
    return this.columns.map((c) => ({ keys: [...new Set(c.notes.map((n) => n.midi))].sort((a, b) => a - b) }))
  }

  get isEmpty(): boolean {
    return this.columns.length === 0
  }

  /** What is on the staff, with original tempo and dynamics; long pauses are shortened. */
  performance(now: number): TimedNote[] {
    return toPerformance(
      this.columns.flatMap((c) => c.notes),
      now,
    )
  }

  clear(): void {
    this.columns = []
  }
}
