import type { NoteSink } from './types'

/** One recorded piano note every minor third (A0, C1, D♯1, F♯1 … C8); the rest is pitch-shifted. */
export const SAMPLE_KEYS: readonly number[] = Array.from({ length: 30 }, (_, i) => 21 + i * 3)

const SAMPLE_NAMES: Record<number, string> = { 0: 'C', 3: 'Ds', 6: 'Fs', 9: 'A' }

export function sampleFileName(midi: number): string {
  return `${SAMPLE_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}.mp3`
}

/** The nearest recorded key; shifting by at most a semitone and a half keeps the timbre natural. */
export function nearestSample(midi: number): number {
  return SAMPLE_KEYS.reduce((best, key) => (Math.abs(key - midi) < Math.abs(best - midi) ? key : best))
}

/** Loudness grows faster than linear with velocity, like on a real piano. */
export function velocityGain(velocity: number): number {
  return Math.pow(Math.min(127, Math.max(1, velocity)) / 127, 1.6)
}

/** Like a damper settling on the string: soft, not cut off. */
const RELEASE_SECONDS = 0.35
const MASTER_GAIN = 0.8

interface Voice {
  source: AudioBufferSourceNode
  gain: GainNode
}

/**
 * Plays the piano samples through the tablet's speaker. The samples are part of the
 * build, so the service worker caches them and the sound also works offline.
 */
export class SamplePlayer implements NoteSink {
  private context: AudioContext | null = null
  private master: GainNode | null = null
  private buffers = new Map<number, AudioBuffer>()
  private loading: Promise<void> | null = null
  private voices = new Map<number, Voice[]>()

  constructor(private readonly baseUrl = 'samples/') {}

  static isSupported(): boolean {
    return typeof window !== 'undefined' && 'AudioContext' in window
  }

  /** Loads all samples; called early so the first note is not delayed. */
  load(): Promise<void> {
    if (!SamplePlayer.isSupported()) return Promise.resolve()
    this.loading ??= Promise.all(SAMPLE_KEYS.map((key) => this.loadSample(key))).then(() => undefined)
    return this.loading
  }

  /**
   * Browsers only start audio after a user gesture; every tap calls this, so the
   * first tone after start-up is not lost.
   */
  unlock(): void {
    if (this.context?.state === 'suspended') void this.context.resume()
  }

  noteOn(midi: number, velocity: number): void {
    const context = this.audioContext()
    const sampleKey = nearestSample(midi)
    const buffer = this.buffers.get(sampleKey)
    if (!context || !buffer) {
      void this.load()
      return
    }
    this.unlock()
    const source = context.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = Math.pow(2, (midi - sampleKey) / 12)
    const gain = context.createGain()
    gain.gain.value = velocityGain(velocity)
    source.connect(gain).connect(this.master!)
    source.start()
    const voice = { source, gain }
    this.voices.set(midi, [...(this.voices.get(midi) ?? []), voice])
    source.onended = () => this.voices.set(midi, (this.voices.get(midi) ?? []).filter((v) => v !== voice))
  }

  noteOff(midi: number): void {
    const context = this.context
    if (!context) return
    for (const { source, gain } of this.voices.get(midi) ?? []) {
      gain.gain.setTargetAtTime(0, context.currentTime, RELEASE_SECONDS / 3)
      source.stop(context.currentTime + RELEASE_SECONDS * 4)
    }
    this.voices.delete(midi)
  }

  private audioContext(): AudioContext | null {
    if (!SamplePlayer.isSupported()) return null
    if (!this.context) {
      this.context = new AudioContext({ latencyHint: 'interactive' })
      this.master = this.context.createGain()
      this.master.gain.value = MASTER_GAIN
      this.master.connect(this.context.destination)
    }
    return this.context
  }

  private async loadSample(key: number): Promise<void> {
    try {
      const response = await fetch(this.baseUrl + sampleFileName(key))
      const data = await response.arrayBuffer()
      this.buffers.set(key, await this.audioContext()!.decodeAudioData(data))
    } catch {
      // A missing sample leaves its keys silent; the app works without sound.
    }
  }
}
