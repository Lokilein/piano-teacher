import type { PieceRecord } from '@/storage'
import type { SightReadingMode, SightReadingResult } from './sightReadingSession'
import { median } from './statistics'

/**
 * One number per piece, 0–100. "Warten" only knows whether the notes were hit;
 * "Durchspielen" weighs notes and rhythm equally – a piece with the right notes
 * but no beat is only half done.
 */
export function pieceScore(result: Pick<SightReadingResult, 'noteAccuracy' | 'rhythmAccuracy'>, mode: SightReadingMode): number {
  if (mode === 'wait') return result.noteAccuracy
  return Math.round((result.noteAccuracy + (result.rhythmAccuracy ?? 0)) / 2)
}

export interface ScoreDay {
  day: string
  median: number
  count: number
}

export interface ScoreHistory {
  /** Practice days with pieces only, oldest first. */
  days: ScoreDay[]
  overall: number | null
  /** The latest pieces, newest first. */
  recent: PieceRecord[]
  count: number
}

export interface ScoreFilter {
  mode: SightReadingMode
  /**
   * Repeats are off by default: a piece played again is no longer read at sight,
   * and its better score would flatter the history.
   */
  includeRepeats: boolean
}

const RECENT = 10

/** How the score develops per practice day, for one mode – the modes score differently. */
export function scoreHistory(records: readonly PieceRecord[], filter: ScoreFilter): ScoreHistory {
  const relevant = records.filter((r) => r.mode === filter.mode && (filter.includeRepeats || !r.repeat)).sort((a, b) => a.at - b.at)
  const byDay = new Map<string, number[]>()
  for (const record of relevant) byDay.set(record.day, [...(byDay.get(record.day) ?? []), record.score])
  const days = [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, scores]) => ({ day, median: Math.round(median(scores)!), count: scores.length }))
  const overall = median(relevant.map((r) => r.score))
  return {
    days,
    // Whole numbers like the scores themselves.
    overall: overall === null ? null : Math.round(overall),
    recent: relevant.slice(-RECENT).reverse(),
    count: relevant.length,
  }
}
