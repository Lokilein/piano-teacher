import { Sequencer } from './sequencer'
import { type NoteSink, type SoundNote, type Timers, browserTimers } from './types'

/**
 * The app's single sound output. With the piano connected everything sounds on the
 * piano (MIDI-Out), otherwise on the tablet. Keys played on the piano are never
 * echoed: the piano already sounds by itself.
 */
export class SoundOutput {
  private external: NoteSink | null = null
  private readonly sequencer: Sequencer
  private readonly listeners = new Set<(playing: boolean) => void>()

  constructor(
    private readonly speaker: NoteSink,
    timers: Timers = browserTimers,
  ) {
    this.sequencer = new Sequencer(() => this.sink, timers)
  }

  /** The piano's MIDI-Out port, or null to use the tablet's speaker. */
  setExternal(sink: NoteSink | null): void {
    this.stop()
    this.external = sink
  }

  get usesPiano(): boolean {
    return this.external !== null
  }

  get isPlaying(): boolean {
    return this.sequencer.isPlaying
  }

  /** True while the app plays; the UI shows it, the session ignores keys meanwhile. */
  onPlayingChange(listener: (playing: boolean) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  async play(notes: readonly SoundNote[]): Promise<void> {
    const done = this.sequencer.play(notes)
    this.emit(this.sequencer.isPlaying)
    await done
    if (!this.sequencer.isPlaying) this.emit(false)
  }

  stop(): void {
    const wasPlaying = this.sequencer.isPlaying
    this.sequencer.stop()
    if (wasPlaying) this.emit(false)
  }

  /** A key on the on-screen keyboard: sounds right away and cuts off a running replay. */
  keyDown(midi: number, velocity: number): void {
    this.stop()
    this.sink.noteOn(midi, velocity)
  }

  keyUp(midi: number): void {
    this.sink.noteOff(midi)
  }

  private get sink(): NoteSink {
    return this.external ?? this.speaker
  }

  private emit(playing: boolean): void {
    for (const listener of this.listeners) listener(playing)
  }
}
