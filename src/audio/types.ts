/**
 * Something that makes notes audible: the piano via MIDI-Out or the tablet's
 * speaker. Kept free of domain imports like the other adapters.
 */
export interface NoteSink {
  noteOn(midi: number, velocity: number): void
  noteOff(midi: number): void
}

/** Structurally the same as the theory's TimedNote. */
export interface SoundNote {
  midi: number
  startMs: number
  durationMs: number
  velocity: number
}

/** setTimeout/clearTimeout, replaceable in tests. */
export interface Timers {
  set(callback: () => void, ms: number): unknown
  clear(handle: unknown): void
}

export const browserTimers: Timers = {
  set: (callback, ms) => setTimeout(callback, ms),
  clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
}
