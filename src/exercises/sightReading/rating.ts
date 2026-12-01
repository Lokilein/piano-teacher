import { TICKS_PER_QUARTER, midiOf, tickMs } from '@/theory'
import type { Piece } from './piece'
import type { EventRef } from './steps'

/** A key played during "Durchspielen"; times in ms from beat 1 of the piece. */
export interface PlayedNote {
  midi: number
  on: number
  /** Null while the key was still held at the end. */
  off: number | null
}

export type Timing = 'onTime' | 'early' | 'late'

export interface ExpectedRating {
  midi: number
  startMs: number
  durationMs: number
  event: EventRef
  /** How it was hit, or null if it was not played. */
  timing: Timing | null
}

export interface PlayedRating {
  midi: number
  /** Shifted by the common delay (offsetMs), so it lines up with the expected notes. */
  startMs: number
  durationMs: number
  /** "extra": no expected note fits it – a wrong or additional key. */
  timing: Timing | 'extra'
}

export interface PerformanceRating {
  /** 0–100: hits against all expected notes plus extra keys. */
  noteAccuracy: number
  /** 0–100: how close the hit notes came to their beat; null if nothing was hit. */
  rhythmAccuracy: number | null
  hits: number
  missed: number
  extra: number
  /** The common delay that was taken out, e.g. latency of the speaker or a calm start. */
  offsetMs: number
  expected: ExpectedRating[]
  played: PlayedRating[]
}

/** Keys struck within this time count as one chord; their order does not matter. */
const CHORD_WINDOW_MS = 80
/** A note further away from its beat than this is not counted as played. */
const MAX_DISTANCE_BEATS = 2
/** A constant delay is forgiven only up to here; a slower start than that counts. */
const MAX_OFFSET_BEATS = 0.25
/** Within this the note is on time and gets full marks … */
const ON_TIME_BEATS = 0.12
/** … and here it no longer earns anything. */
const ZERO_BEATS = 0.5

/**
 * Compares what was played with the piece. Notes are matched in order (a longest
 * common subsequence of the keys), so that one wrong or missing note does not
 * shift all following ones. Timing is judged relative to the beat, with a common
 * delay taken out.
 */
export function ratePerformance(piece: Piece, bpm: number, playedNotes: readonly PlayedNote[]): PerformanceRating {
  const tick = tickMs(bpm)
  const beat = tick * TICKS_PER_QUARTER
  const expected = piece.parts
    .flatMap((part) =>
      part.events.flatMap((event, index) =>
        event.pitches.map((p) => ({
          midi: midiOf(p),
          startMs: event.tick * tick,
          durationMs: event.duration * tick,
          event: { hand: part.hand, index },
        })),
      ),
    )
    .sort((a, b) => a.startMs - b.startMs || a.midi - b.midi)
    // Middle C written in both hands at once is one key.
    .filter((e, i, all) => i === 0 || e.midi !== all[i - 1].midi || e.startMs !== all[i - 1].startMs)
  const played = inChordOrder(playedNotes)

  const pairs = align(expected, played, (e, p) => e.midi === p.midi && Math.abs(p.on - e.startMs) <= MAX_DISTANCE_BEATS * beat)
  const deviations = pairs.map(([e, p]) => played[p].on - expected[e].startMs)
  const offsetMs = clamp(median(deviations), -MAX_OFFSET_BEATS * beat, MAX_OFFSET_BEATS * beat)

  const timingOf = (deviation: number): Timing => {
    const off = deviation - offsetMs
    if (Math.abs(off) <= ON_TIME_BEATS * beat) return 'onTime'
    return off < 0 ? 'early' : 'late'
  }
  const expectedTiming = new Map<number, Timing>()
  const playedTiming = new Map<number, Timing>()
  let rhythmSum = 0
  for (const [e, p] of pairs) {
    const deviation = played[p].on - expected[e].startMs
    const timing = timingOf(deviation)
    expectedTiming.set(e, timing)
    playedTiming.set(p, timing)
    rhythmSum += rhythmScore(Math.abs(deviation - offsetMs) / beat)
  }

  const end = Math.max(0, ...played.map((p) => p.on))
  const hits = pairs.length
  const extra = played.length - hits
  return {
    noteAccuracy: percent(hits, expected.length + extra),
    rhythmAccuracy: hits === 0 ? null : Math.round((100 * rhythmSum) / hits),
    hits,
    missed: expected.length - hits,
    extra,
    offsetMs,
    expected: expected.map((e, i) => ({ ...e, timing: expectedTiming.get(i) ?? null })),
    played: played.map((p, i) => ({
      midi: p.midi,
      startMs: p.on - offsetMs,
      durationMs: Math.max(0, (p.off ?? end + beat) - p.on),
      timing: playedTiming.get(i) ?? 'extra',
    })),
  }
}

/** Full marks within ON_TIME_BEATS, falling linearly to nothing at ZERO_BEATS. */
function rhythmScore(offBeats: number): number {
  return clamp(1 - (offBeats - ON_TIME_BEATS) / (ZERO_BEATS - ON_TIME_BEATS), 0, 1)
}

/** Sorted by time, but keys of one chord by pitch – like the expected notes. */
function inChordOrder(notes: readonly PlayedNote[]): PlayedNote[] {
  const byTime = [...notes].sort((a, b) => a.on - b.on)
  const result: PlayedNote[] = []
  let chord: PlayedNote[] = []
  for (const note of byTime) {
    if (chord.length > 0 && note.on - chord[0].on > CHORD_WINDOW_MS) {
      result.push(...chord.sort((a, b) => a.midi - b.midi))
      chord = []
    }
    chord.push(note)
  }
  result.push(...chord.sort((a, b) => a.midi - b.midi))
  return result
}

/** Longest common subsequence; returns index pairs [expected, played]. */
function align<E, P>(expected: readonly E[], played: readonly P[], matches: (e: E, p: P) => boolean): [number, number][] {
  const n = expected.length
  const m = played.length
  const table = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      table[i][j] = matches(expected[i], played[j]) ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1])
    }
  }
  const pairs: [number, number][] = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (matches(expected[i], played[j]) && table[i][j] === table[i + 1][j + 1] + 1) {
      pairs.push([i, j])
      i++
      j++
    } else if (table[i + 1][j] >= table[i][j + 1]) i++
    else j++
  }
  return pairs
}

function median(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value))
}

function percent(part: number, whole: number): number {
  return whole === 0 ? 100 : Math.round((100 * part) / whole)
}
