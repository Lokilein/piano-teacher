import { Sequencer } from './sequencer'
import { type NoteSink, type SoundNote, type Timers, browserTimers } from './types'

/** A quick tap on the screen still sounds like a note, not a click. */
export const MIN_SCREEN_NOTE_MS = 800

/**
 * The app's single sound output. With the piano connected everything sounds on the
 * piano (MIDI-Out), otherwise on the tablet. Keys played on the piano are never
 * echoed: the piano already sounds by itself.
 */
export class SoundOutput {
  private external: NoteSink | null = null
  private readonly sequencer: Sequencer
  private readonly listeners = new Set<(playing: boolean) => void>()
  private readonly keysDown = new Map<number, number>()
  private readonly pendingReleases = new Map<number, unknown>()
  private volume = 1
  /** The volume of the running performance; a recorded answer brings its own. */
  private performanceVolume = 1
  /** Every note the app plays passes here, so the volume applies to piano and speaker alike. */
  private readonly output: NoteSink = {
    noteOn: (midi, velocity) => this.target.noteOn(midi, velocity * this.volume),
    noteOff: (midi) => this.target.noteOff(midi),
  }
  private readonly performanceOutput: NoteSink = {
    noteOn: (midi, velocity) => this.target.noteOn(midi, velocity * this.performanceVolume),
    noteOff: (midi) => this.target.noteOff(midi),
  }

  constructor(
    private readonly speaker: NoteSink,
    private readonly timers: Timers = browserTimers,
    private readonly now: () => number = () => performance.now(),
  ) {
    this.sequencer = new Sequencer(() => this.performanceOutput, timers)
  }

  /** The piano's MIDI-Out port, or null to use the tablet's speaker. */
  setExternal(sink: NoteSink | null): void {
    this.stop()
    this.external = sink
  }

  /**
   * 0–1. Scales the velocity rather than the piano's master volume (MIDI CC 7),
   * because that would also make my own playing on the piano quieter.
   */
  setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0, volume))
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

  /**
   * Plays at the app's volume, unless `volume` (0–1) is given: the replay of my own
   * answer has a level of its own, as its velocities come from my playing.
   */
  async play(notes: readonly SoundNote[], volume?: number): Promise<void> {
    this.performanceVolume = volume ?? this.volume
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
    this.releaseNow(midi)
    this.keysDown.set(midi, this.now())
    this.output.noteOn(midi, velocity)
  }

  keyUp(midi: number): void {
    const pressedAt = this.keysDown.get(midi)
    if (pressedAt === undefined) return
    this.keysDown.delete(midi)
    const remaining = pressedAt + MIN_SCREEN_NOTE_MS - this.now()
    if (remaining <= 0) {
      this.output.noteOff(midi)
      return
    }
    this.pendingReleases.set(
      midi,
      this.timers.set(() => this.releaseNow(midi), remaining),
    )
  }

  /** Ends a key that still rings after a short tap, e.g. before it is pressed again. */
  private releaseNow(midi: number): void {
    const pending = this.pendingReleases.get(midi)
    if (pending === undefined) return
    this.timers.clear(pending)
    this.pendingReleases.delete(midi)
    this.output.noteOff(midi)
  }

  private get target(): NoteSink {
    return this.external ?? this.speaker
  }

  private emit(playing: boolean): void {
    for (const listener of this.listeners) listener(playing)
  }
}
