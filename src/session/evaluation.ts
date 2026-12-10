import { type Category, isEarTaskId, parseTaskId } from '@/exercises'
import { chroma, midiOf } from '@/theory'
import type { AttemptRecord } from '@/storage'
import { median, percentile } from './statistics'

/**
 * Evaluations for the statistics page. The unit of time is the practice day:
 * only days with attempts exist, so days without practice leave no gap.
 */

/** Percentile shown next to the median, the same one that marks slow tasks. */
export const SLOW_PERCENTILE = 0.7

/** Points in the small trend line of an overview tile. */
export const TREND_POINTS = 12

export function isTimed(attempt: AttemptRecord): boolean {
  return !attempt.gaveUp && attempt.timeMs !== null
}

/** Ear training counts right or wrong, so it is evaluated apart from the timed tasks. */
export function earOnly(attempts: readonly AttemptRecord[]): AttemptRecord[] {
  return attempts.filter((a) => isEarTaskId(a.taskId))
}

export function withoutEar(attempts: readonly AttemptRecord[]): AttemptRecord[] {
  return attempts.filter((a) => !isEarTaskId(a.taskId))
}

/** Share of attempts right at the first go: no wrong key, not given up. Null without attempts. */
export function hitRate(attempts: readonly AttemptRecord[]): number | null {
  if (attempts.length === 0) return null
  return attempts.filter((a) => !a.gaveUp && a.errors === 0).length / attempts.length
}

export function practiceDays(attempts: readonly AttemptRecord[]): string[] {
  return [...new Set(attempts.map((a) => a.day))].sort()
}

function times(attempts: readonly AttemptRecord[]): number[] {
  return attempts.filter(isTimed).map((a) => a.timeMs!)
}

/** A task is a reference for other days only once it has this many timed attempts. */
export const MIN_REFERENCE_ATTEMPTS = 3

export interface DayChange {
  day: string
  /** How much slower than usual; negative = faster. */
  change: number
  /** Timed attempts that day that could be compared. */
  count: number
}

/**
 * How much faster or slower each practice day was than usual, task by task.
 * Every timed attempt is compared with the overall median of its own task, and
 * the day gets the median of these ratios. A plain median of all times would
 * depend on which tasks were asked: a day of problem cases would look slow only
 * because it asked the slow tasks. Tasks with too few attempts have no reliable
 * median yet and are left out.
 */
export function dailyChanges(attempts: readonly AttemptRecord[]): DayChange[] {
  const timed = attempts.filter(isTimed)
  const byTask = new Map<string, number[]>()
  for (const a of timed) byTask.set(a.taskId, [...(byTask.get(a.taskId) ?? []), a.timeMs!])
  const usual = new Map<string, number>()
  for (const [taskId, values] of byTask) {
    if (values.length >= MIN_REFERENCE_ATTEMPTS) usual.set(taskId, median(values)!)
  }

  const ratiosByDay = new Map<string, number[]>()
  for (const a of timed) {
    const reference = usual.get(a.taskId)
    if (!reference) continue
    ratiosByDay.set(a.day, [...(ratiosByDay.get(a.day) ?? []), a.timeMs! / reference])
  }
  return [...ratiosByDay.keys()].sort().map((day) => {
    const ratios = ratiosByDay.get(day)!
    return { day, change: median(ratios)! - 1, count: ratios.length }
  })
}

/**
 * What the tile can say about today. Practising today does not always give a
 * comparison: ear training and given-up tasks have no times, and new tasks no
 * usual time yet.
 */
export type TodayStatus = 'compared' | 'notPractised' | 'untimed' | 'noReference'

export interface CategoryOverview {
  category: Category
  /** Whether the category has any timed attempts. */
  hasData: boolean
  today: TodayStatus
  /** Today against usual, task by task (see `dailyChanges`); negative = faster. */
  change: number | null
  /** Plain medians for orientation; they depend on which tasks were asked. */
  medianToday: number | null
  medianOverall: number | null
  /** Change per practice day, the latest ones. */
  trend: number[]
  /** Ear training: share right at the first go; null if never practised by ear. */
  ear: { today: number | null; overall: number } | null
}

/**
 * "Today" is always the real today, so the tile shows whether I practised today.
 * Gaps are only skipped in the past: the trend lists practice days only.
 * All attempts count, whatever the selection mode, since the change compares
 * every task with itself.
 */
export function categoryOverview(category: Category, attempts: readonly AttemptRecord[], today: string): CategoryOverview {
  const all = attempts.filter((a) => a.category === category)
  const own = withoutEar(all)
  const heard = earOnly(all)
  const ownToday = own.filter((a) => a.day === today)
  const changes = dailyChanges(own)
  const change = changes.find((d) => d.day === today)?.change ?? null
  return {
    category,
    hasData: own.length > 0,
    today: todayStatus(all.filter((a) => a.day === today), ownToday, change),
    change,
    medianToday: median(times(ownToday)),
    medianOverall: median(times(own)),
    trend: changes.slice(-TREND_POINTS).map((d) => d.change),
    ear: heard.length === 0 ? null : { today: hitRate(heard.filter((a) => a.day === today)), overall: hitRate(heard)! },
  }
}

function todayStatus(today: readonly AttemptRecord[], ownToday: readonly AttemptRecord[], change: number | null): TodayStatus {
  if (change !== null) return 'compared'
  if (today.length === 0) return 'notPractised'
  return ownToday.some(isTimed) ? 'noReference' : 'untimed'
}

export function relativeChange(value: number | null, reference: number | null): number | null {
  if (value === null || reference === null || reference === 0) return null
  return (value - reference) / reference
}

export interface TimeFigures {
  median: number | null
  p70: number | null
  attempts: number
  /** Share of attempts with a wrong key or "Weiß ich nicht". */
  errorRate: number
}

export interface TaskEvaluation {
  taskId: string
  overall: TimeFigures
  /** Null when the task was not practised on the chosen day. */
  day: TimeFigures | null
  /** Median of the day against the overall median; negative = faster. */
  change: number | null
}

function figures(attempts: readonly AttemptRecord[]): TimeFigures {
  const values = times(attempts)
  return {
    median: median(values),
    p70: percentile(values, SLOW_PERCENTILE),
    attempts: attempts.length,
    errorRate: attempts.length === 0 ? 0 : attempts.filter((a) => a.gaveUp || a.errors > 0).length / attempts.length,
  }
}

/** Every task with attempts, the day against overall; sorted by change, biggest improvement first. */
export function evaluateTasks(attempts: readonly AttemptRecord[], day: string | null): TaskEvaluation[] {
  const byTask = new Map<string, AttemptRecord[]>()
  for (const a of attempts) byTask.set(a.taskId, [...(byTask.get(a.taskId) ?? []), a])
  const result = [...byTask].map(([taskId, own]): TaskEvaluation => {
    const overall = figures(own)
    const onDay = own.filter((a) => a.day === day)
    const dayFigures = onDay.length > 0 ? figures(onDay) : null
    return { taskId, overall, day: dayFigures, change: relativeChange(dayFigures?.median ?? null, overall.median) }
  })
  return result.sort(byChange)
}

function byChange(a: TaskEvaluation, b: TaskEvaluation): number {
  if (a.change === null || b.change === null) return a.change === null ? (b.change === null ? 0 : 1) : -1
  return a.change - b.change
}

/** Tasks with a median, slowest first. */
export function slowestTasks(tasks: readonly TaskEvaluation[]): TaskEvaluation[] {
  return tasks.filter((t) => t.overall.median !== null).sort((a, b) => b.overall.median! - a.overall.median!)
}

export interface KeyHeat {
  /** Note tasks read on a staff: median time per piano key. */
  byKey: Map<number, number>
  /** Note tasks asked by name (any octave): median time per pitch class 0–11. */
  byPitchClass: Map<number, number>
}

/** Reaction time per key for the keyboard heatmap; enharmonic spellings share their key. */
export function keyHeat(attempts: readonly AttemptRecord[]): KeyHeat {
  const byKey = new Map<number, number[]>()
  const byPitchClass = new Map<number, number[]>()
  for (const a of attempts.filter(isTimed)) {
    const task = parseTaskId(a.taskId)
    if (task?.category !== 'notes') continue
    const [map, key] = task.pitch ? [byKey, midiOf(task.pitch)] : [byPitchClass, chroma(task.pitchClass)]
    map.set(key, [...(map.get(key) ?? []), a.timeMs!])
  }
  const medians = (map: Map<number, number[]>) => new Map([...map].map(([key, values]) => [key, median(values)!]))
  return { byKey: medians(byKey), byPitchClass: medians(byPitchClass) }
}
