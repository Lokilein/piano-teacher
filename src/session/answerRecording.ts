import type { TimedNote } from '@/theory'

/** Thinking pauses are shortened on replay, so the answer is heard as music. */
export const MAX_REPLAY_GAP_MS = 1500
/** A key still held (or never released) rings at most this long. */
export const MAX_REPLAY_NOTE_MS = 3000
export const FALLBACK_VELOCITY = 80

export interface RecordedNote {
  midi: number
  velocity: number
  on: number
  /** Null while the key is still held. */
  off: number | null
  fromPiano: boolean
}

/**
 * Turns played keys into a performance that starts at 0, with original tempo and
 * dynamics; `now` closes keys that are still held.
 */
export function toPerformance(notes: readonly RecordedNote[], now: number): TimedNote[] {
  const sorted = [...notes].sort((a, b) => a.on - b.on)
  if (sorted.length === 0) return []
  let shift = sorted[0].on
  let previousOn = sorted[0].on
  return sorted.map((n) => {
    // Long pauses are cut down; the notes after them move forward.
    const gap = n.on - previousOn
    if (gap > MAX_REPLAY_GAP_MS) shift += gap - MAX_REPLAY_GAP_MS
    previousOn = n.on
    const duration = Math.min((n.off ?? now) - n.on, MAX_REPLAY_NOTE_MS)
    return { midi: n.midi, startMs: n.on - shift, durationMs: Math.max(duration, 50), velocity: n.velocity }
  })
}

/**
 * Records the keys played for one task, to replay "Meine Antwort" on the result
 * page. Only the last run counts: a wrong key starts a new run, like in the
 * evaluators. Keys still held at that moment stay in, because a chord can be
 * corrected by moving one finger.
 */
export class AnswerRecording {
  private notes: RecordedNote[] = []
  private runStart = 0
  /** Keys held when the run restarted; they belong to it if still held when it is finished. */
  private carried: RecordedNote[] = []
  private finishedAt: number | null = null

  press(midi: number, time: number, velocity: number | undefined, fromPiano: boolean): void {
    this.notes.push({ midi, velocity: velocity ?? FALLBACK_VELOCITY, on: time, off: null, fromPiano })
  }

  release(midi: number, time: number): void {
    const open = this.notes.findLast((n) => n.midi === midi && n.off === null)
    if (open) open.off = time
  }

  /**
   * After a mistake the next run starts. `wrongPress`: the mistake was the last key
   * pressed (not a release). `startsNewRun`: that key is itself a valid first note of
   * the next run, e.g. a scale started over in another octave.
   */
  restartRun(wrongPress: boolean, startsNewRun: boolean): void {
    const wrongKey = wrongPress ? this.notes.length - 1 : this.notes.length
    this.carried = this.notes.slice(0, wrongKey).filter((n) => n.off === null)
    this.runStart = wrongPress && startsNewRun ? wrongKey : this.notes.length
  }

  /** The task was solved; releases after this moment still shape the replay. */
  finish(time: number): void {
    this.finishedAt = time
  }

  /** True if the last run was played on the piano – screen clicks are not worth replaying. */
  get hasPianoAnswer(): boolean {
    const run = this.lastRun()
    return run.length > 0 && run.every((n) => n.fromPiano)
  }

  /** The last run as a performance; `now` closes keys that are still held. */
  performance(now: number): TimedNote[] {
    return toPerformance(this.lastRun(), now)
  }

  private lastRun(): RecordedNote[] {
    const end = this.finishedAt ?? Infinity
    const stillHeld = this.carried.filter((n) => n.off === null || n.off >= end)
    return [...stillHeld, ...this.notes.slice(this.runStart)]
  }
}
