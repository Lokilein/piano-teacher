import { type AnswerMode, answerModeOfTaskId, isEarTaskId } from '@/exercises'
import type { AttemptRecord } from '@/storage'

export function median(values: readonly number[]): number | null {
  return percentile(values, 0.5)
}

/** Linear interpolation between closest ranks; null for empty input. */
export function percentile(values: readonly number[], p: number): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const rank = p * (sorted.length - 1)
  const lower = Math.floor(rank)
  const upper = Math.ceil(rank)
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (rank - lower)
}

export interface ProblemPolicy {
  /** Last n attempts per task count for its median; null = all attempts. */
  window: number | null
  /** Fewer timed attempts than this counts as "no data yet" (ear training: fewer attempts). */
  minAttempts: number
  /** Any error or give-up within the last n attempts makes a task a problem case. */
  errorWindow: number
  /** Tasks slower than this percentile of their category are problem cases. */
  slowPercentile: number
}

export const DEFAULT_PROBLEM_POLICY: ProblemPolicy = {
  window: 20,
  minAttempts: 3,
  errorWindow: 3,
  slowPercentile: 0.7,
}

export type ProblemReason = 'noData' | 'slow' | 'errors'

export interface TaskStats {
  taskId: string
  /** Median time in ms of the successful attempts within the window. */
  median: number | null
  timedAttempts: number
  reasons: ProblemReason[]
}

export function isProblem(stats: TaskStats | undefined): boolean {
  return !stats || stats.reasons.length > 0
}

/**
 * Classifies tasks of one category. The slow threshold is computed from the
 * medians of all tasks with enough data in that category, so the comparison
 * stays within the category (notes with notes, chords with chords), and within
 * one way of answering (played, named, spelled).
 */
export function analyzeCategory(
  attempts: readonly AttemptRecord[],
  taskIds: readonly string[],
  policy: ProblemPolicy = DEFAULT_PROBLEM_POLICY,
): Map<string, TaskStats> {
  const byTask = groupChronologically(attempts)
  const raw = new Map<string, { median: number | null; timed: number; recentErrors: boolean; ear: boolean }>()
  for (const taskId of new Set([...taskIds, ...byTask.keys()])) {
    const history = byTask.get(taskId) ?? []
    const windowed = policy.window === null ? history : history.slice(-policy.window)
    const times = windowed.filter((a) => !a.gaveUp && a.timeMs !== null).map((a) => a.timeMs!)
    const recentErrors = history.slice(-policy.errorWindow).some((a) => a.gaveUp || a.errors > 0)
    // Ear training has no times; there every attempt counts as data, and only mistakes make a problem case.
    const timed = isEarTaskId(taskId) ? windowed.length : times.length
    raw.set(taskId, { median: median(times), timed, recentErrors, ear: isEarTaskId(taskId) })
  }

  // Tapping and finding keys take different times: each way of answering is compared only with itself.
  const thresholds = new Map<AnswerMode, number | null>()
  for (const mode of ['play', 'name', 'spell'] as const) {
    const reliable = [...raw]
      .filter(([taskId, r]) => !r.ear && r.timed >= policy.minAttempts && answerModeOfTaskId(taskId) === mode)
      .map(([, r]) => r.median!)
    thresholds.set(mode, percentile(reliable, policy.slowPercentile))
  }

  const result = new Map<string, TaskStats>()
  for (const [taskId, r] of raw) {
    const reasons: ProblemReason[] = []
    const threshold = thresholds.get(answerModeOfTaskId(taskId))!
    if (r.timed < policy.minAttempts) reasons.push('noData')
    else if (!r.ear && threshold !== null && r.median! > threshold) reasons.push('slow')
    if (r.recentErrors) reasons.push('errors')
    result.set(taskId, { taskId, median: r.median, timedAttempts: r.timed, reasons })
  }
  return result
}

function groupChronologically(attempts: readonly AttemptRecord[]): Map<string, AttemptRecord[]> {
  const groups = new Map<string, AttemptRecord[]>()
  for (const attempt of [...attempts].sort((a, b) => a.at - b.at)) {
    const list = groups.get(attempt.taskId) ?? []
    list.push(attempt)
    groups.set(attempt.taskId, list)
  }
  return groups
}
