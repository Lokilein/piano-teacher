/**
 * Note values and time signatures. Durations are counted in sixteenths (ticks),
 * the shortest value the app writes, so every position in a measure is an integer.
 */

export const TICKS_PER_QUARTER = 4

/** The note values the app writes, in ticks: sixteenth … whole. */
export const DURATIONS = {
  sixteenth: 1,
  eighth: 2,
  dottedEighth: 3,
  quarter: 4,
  dottedQuarter: 6,
  half: 8,
  dottedHalf: 12,
  whole: 16,
} as const
export type DurationName = keyof typeof DURATIONS

/** Only simple meters with a quarter beat for now: 2/4, 3/4, 4/4. */
export interface TimeSignature {
  beats: 2 | 3 | 4
  beatValue: 4
}

export const TIME_SIGNATURES: readonly TimeSignature[] = [
  { beats: 2, beatValue: 4 },
  { beats: 3, beatValue: 4 },
  { beats: 4, beatValue: 4 },
]

/** "3/4" – stable id and label alike. */
export function timeSignatureId(time: TimeSignature): string {
  return `${time.beats}/${time.beatValue}`
}

export function parseTimeSignature(id: string): TimeSignature {
  const found = TIME_SIGNATURES.find((t) => timeSignatureId(t) === id)
  if (!found) throw new Error(`Unknown time signature: ${id}`)
  return found
}

export function measureTicks(time: TimeSignature): number {
  return time.beats * TICKS_PER_QUARTER
}

/**
 * Beats that carry weight: the first of a measure always, in 4/4 also the third.
 * Melodies put chord tones there, so the harmony is heard.
 */
export function isStrongBeat(tickInMeasure: number, time: TimeSignature): boolean {
  if (tickInMeasure === 0) return true
  return time.beats === 4 && tickInMeasure === 2 * TICKS_PER_QUARTER
}

export function isOnBeat(tickInMeasure: number): boolean {
  return tickInMeasure % TICKS_PER_QUARTER === 0
}

/** Milliseconds of a tick at a tempo given in quarter notes per minute. */
export function tickMs(bpm: number): number {
  return 60_000 / bpm / TICKS_PER_QUARTER
}
