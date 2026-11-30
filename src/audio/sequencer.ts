import { type NoteSink, type SoundNote, type Timers, browserTimers } from './types'

interface SoundEvent {
  at: number
  on: boolean
  note: SoundNote
}

/**
 * Plays timed notes on a sink. Only one performance at a time: a new one (or a
 * live key) stops the previous, so replays never pile up.
 */
export class Sequencer {
  private handles: unknown[] = []
  private sounding = new Set<number>()
  private finish: (() => void) | null = null

  constructor(
    private readonly sink: () => NoteSink,
    private readonly timers: Timers = browserTimers,
  ) {}

  get isPlaying(): boolean {
    return this.finish !== null
  }

  /** Resolves when the performance has ended or was stopped. */
  play(notes: readonly SoundNote[]): Promise<void> {
    this.stop()
    if (notes.length === 0) return Promise.resolve()
    return new Promise((resolve) => {
      this.finish = resolve
      const events = notes.flatMap((note): SoundEvent[] => [
        { at: note.startMs, on: true, note },
        { at: note.startMs + note.durationMs, on: false, note },
      ])
      // At the same moment a release comes first, so a repeated key sounds again.
      events.sort((a, b) => a.at - b.at || Number(a.on) - Number(b.on))
      const end = events[events.length - 1].at
      this.handles = events.map((event) => this.timers.set(() => this.fire(event), Math.max(0, event.at)))
      this.handles.push(this.timers.set(() => this.end(), end))
    })
  }

  stop(): void {
    for (const handle of this.handles) this.timers.clear(handle)
    this.handles = []
    for (const midi of this.sounding) this.sink().noteOff(midi)
    this.end()
  }

  private fire(event: SoundEvent): void {
    if (event.on) {
      this.sounding.add(event.note.midi)
      this.sink().noteOn(event.note.midi, event.note.velocity)
    } else {
      this.sounding.delete(event.note.midi)
      this.sink().noteOff(event.note.midi)
    }
  }

  private end(): void {
    this.sounding.clear()
    const finish = this.finish
    this.finish = null
    finish?.()
  }
}
