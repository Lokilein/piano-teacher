/** A raw key event from any source (piano or on-screen keyboard). */
export interface KeyEvent {
  type: 'on' | 'off'
  midi: number
  /** Same time base as performance.now(). */
  time: number
  /** Only from the piano (1–127); the replay of an answer keeps its dynamics. */
  velocity?: number
  /** The piano sounds by itself, the on-screen keyboard has to be made audible. */
  source?: 'piano' | 'screen'
}

/** A key event enriched with all keys held after it – chords need the full picture. */
export interface HeldKeyEvent extends KeyEvent {
  held: ReadonlySet<number>
}

export type HeldKeyListener = (event: HeldKeyEvent) => void

/**
 * Merges all input sources and tracks which keys are currently held.
 * Sources push raw events; consumers receive events with the held set.
 */
export class NoteInputHub {
  private readonly heldKeys = new Set<number>()
  private readonly listeners = new Set<HeldKeyListener>()

  push(event: KeyEvent): void {
    if (event.type === 'on') {
      // A repeated note-on for a held key (e.g. after a missed note-off) still counts as a press.
      this.heldKeys.add(event.midi)
    } else if (!this.heldKeys.delete(event.midi)) {
      return
    }
    const enriched: HeldKeyEvent = { ...event, held: new Set(this.heldKeys) }
    for (const listener of this.listeners) listener(enriched)
  }

  /** Releases everything, e.g. when the cable was pulled while keys were held. */
  releaseAll(time: number): void {
    for (const midi of [...this.heldKeys]) this.push({ type: 'off', midi, time })
  }

  subscribe(listener: HeldKeyListener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  get held(): ReadonlySet<number> {
    return this.heldKeys
  }
}
