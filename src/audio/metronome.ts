/** The first beat of a measure is higher and louder, so the count can be followed. */
const ACCENT_HZ = 1600
const BEAT_HZ = 1000
const CLICK_SECONDS = 0.04
const ACCENT_GAIN = 0.6
const BEAT_GAIN = 0.35

export interface MetronomeRun {
  /** Time of the first click, same time base as performance.now(). */
  firstBeatAt: number
  beatMs: number
  beatsPerMeasure: number
  /** Number of clicks: the count-in, plus the piece if the metronome keeps going. */
  beats: number
}

/**
 * Clicks on the tablet's speaker – never on the piano, whose echo would come back
 * as key presses. All clicks are scheduled on the audio clock in advance, so they
 * stay exact even when the page is busy.
 */
export class Metronome {
  private context: AudioContext | null = null
  private oscillators: OscillatorNode[] = []

  static isSupported(): boolean {
    return typeof window !== 'undefined' && 'AudioContext' in window
  }

  /** Browsers only allow sound after a tap; called from the start button. */
  unlock(): void {
    const context = this.audioContext()
    if (context?.state === 'suspended') void context.resume()
  }

  start(run: MetronomeRun, now = performance.now()): void {
    this.stop()
    const context = this.audioContext()
    if (!context) return
    // Scheduled earlier by the output latency, so the click is heard on the beat.
    const latency = context.outputLatency || context.baseLatency || 0
    const toAudioTime = (ms: number) => Math.max(context.currentTime, context.currentTime + (ms - now) / 1000 - latency)
    for (let i = 0; i < run.beats; i++) {
      const accent = i % run.beatsPerMeasure === 0
      const at = toAudioTime(run.firstBeatAt + i * run.beatMs)
      const oscillator = context.createOscillator()
      oscillator.frequency.value = accent ? ACCENT_HZ : BEAT_HZ
      const gain = context.createGain()
      gain.gain.setValueAtTime(accent ? ACCENT_GAIN : BEAT_GAIN, at)
      gain.gain.exponentialRampToValueAtTime(0.001, at + CLICK_SECONDS)
      oscillator.connect(gain).connect(context.destination)
      oscillator.start(at)
      oscillator.stop(at + CLICK_SECONDS)
      this.oscillators.push(oscillator)
    }
  }

  stop(): void {
    for (const oscillator of this.oscillators) {
      try {
        oscillator.stop()
      } catch {
        // Already finished.
      }
      oscillator.disconnect()
    }
    this.oscillators = []
  }

  private audioContext(): AudioContext | null {
    if (!Metronome.isSupported()) return null
    this.context ??= new AudioContext({ latencyHint: 'interactive' })
    return this.context
  }
}
