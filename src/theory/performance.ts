/**
 * How notes sound in time – for playing a task or a solution to the user.
 * Times are relative to the start of the performance, in milliseconds.
 */
export interface TimedNote {
  midi: number
  startMs: number
  durationMs: number
  /** MIDI velocity 1–127. */
  velocity: number
}

/** Together = block chord; broken = arpeggio from the lowest note up. */
export type ChordStyle = 'together' | 'broken' | 'togetherThenBroken'
export const CHORD_STYLES: readonly ChordStyle[] = ['together', 'broken', 'togetherThenBroken']

export const DEFAULT_VELOCITY = 80
/** One step of a melody (a scale note); slow enough to follow every note. */
export const STEP_MS = 650
/** Almost legato, but each note still starts audibly. */
const NOTE_RATIO = 0.95
/** The last note (or a single one) rings out, so it can be heard clearly. */
export const LAST_NOTE_MS = 1500
const BLOCK_CHORD_MS = 2000
/** Silence between the block chord and its arpeggio, so both are heard separately. */
const BREAK_MS = 400

/** Steps one after another; the keys within a step sound together. */
export function performSteps(steps: readonly (readonly number[])[], stepMs = STEP_MS): TimedNote[] {
  const last = steps.length - 1
  return steps.flatMap((keys, i) => keys.map((midi) => note(midi, i * stepMs, i === last ? LAST_NOTE_MS : stepMs * NOTE_RATIO)))
}

/** A chord in the given style. The broken notes ring on until the end, like with the pedal. */
export function performChord(keys: readonly number[], style: ChordStyle): TimedNote[] {
  const sorted = [...keys].sort((a, b) => a - b)
  const block = sorted.map((midi) => note(midi, 0, BLOCK_CHORD_MS))
  if (style === 'together') return block
  const offset = style === 'togetherThenBroken' ? BLOCK_CHORD_MS + BREAK_MS : 0
  const end = offset + (sorted.length - 1) * STEP_MS + LAST_NOTE_MS
  const broken = sorted.map((midi, i) => note(midi, offset + i * STEP_MS, end - offset - i * STEP_MS))
  return style === 'broken' ? broken : [...block, ...broken]
}

/** Total length, e.g. to wait for the end of a performance. */
export function performanceLength(notes: readonly TimedNote[]): number {
  return notes.reduce((end, n) => Math.max(end, n.startMs + n.durationMs), 0)
}

/** Shifts a performance in time, e.g. to play one after another. */
export function delayed(notes: readonly TimedNote[], ms: number): TimedNote[] {
  return notes.map((n) => ({ ...n, startMs: n.startMs + ms }))
}

function note(midi: number, startMs: number, durationMs: number): TimedNote {
  return { midi, startMs, durationMs, velocity: DEFAULT_VELOCITY }
}
