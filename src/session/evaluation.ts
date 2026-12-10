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

/** Problem-case practice picks the slow tasks on purpose and would make a day look worse. */
export function onlyRandom(attempts: readonly AttemptRecord[]): AttemptRecord[] {
  return attempts.filter((a) => a.selection === 'random')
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

export interface DayMedian {
  day: string
  median: number
  /** Successful attempts that day. */
  count: number
}

/** Median time per practice day; days with only given-up tasks are left out. */
export function dailyMedians(attempts: readonly AttemptRecord[]): DayMedian[] {
  const byDay = new Map<string, number[]>()
  for (const a of attempts.filter(isTimed)) byDay.set(a.day, [...(byDay.get(a.day) ?? []), a.timeMs!])
  return [...byDay.keys()].sort().map((day) => {
    const values = byDay.get(day)!
    return { day, median: median(values)!, count: values.length }
  })
}

/**
 * Why the tile has or lacks a median for today. Practising today does not always
 * yield a comparable time: problem-case practice may be left out of the category
 * figures, ear training has no times, and given-up tasks have none either.
 */
export type TodayStatus = 'timed' | 'notPractised' | 'notRandom' | 'untimed'

export interface CategoryOverview {
  category: Category
  /** Whether the category has any timed attempts. */
  hasData: boolean
  /** Median of today; null if there is no comparable time today, see `today`. */
  medianToday: number | null
  today: TodayStatus
  medianOverall: number | null
  /** Relative change of today against overall; negative = faster. */
  change: number | null
  trend: number[]
  /** Ear training: share right at the first go; null if never practised by ear. */
  ear: { today: number | null; overall: number } | null
}

/**
 * "Today" is always the real today, so the tile shows whether I practised today.
 * Gaps are only skipped in the past: the trend lists practice days only.
 * With `randomOnly` the times leave out problem-case practice, but whether I
 * practised today still looks at every attempt.
 */
export function categoryOverview(
  category: Category,
  attempts: readonly AttemptRecord[],
  today: string,
  randomOnly = false,
): CategoryOverview {
  const unfiltered = attempts.filter((a) => a.category === category)
  const all = randomOnly ? onlyRandom(unfiltered) : unfiltered
  const own = withoutEar(all)
  const heard = earOnly(all)
  const medianToday = median(times(own.filter((a) => a.day === today)))
  const medianOverall = median(times(own))
  return {
    category,
    hasData: own.length > 0,
    medianToday,
    today: todayStatus(unfiltered.filter((a) => a.day === today), medianToday, randomOnly),
    medianOverall,
    change: relativeChange(medianToday, medianOverall),
    trend: dailyMedians(own).slice(-TREND_POINTS).map((d) => d.median),
    ear: heard.length === 0 ? null : { today: hitRate(heard.filter((a) => a.day === today)), overall: hitRate(heard)! },
  }
}

function todayStatus(today: readonly AttemptRecord[], medianToday: number | null, randomOnly: boolean): TodayStatus {
  if (medianToday !== null) return 'timed'
  if (today.length === 0) return 'notPractised'
  const timedElsewhere = withoutEar(today).some((a) => isTimed(a) && a.selection !== 'random')
  return randomOnly && timedElsewhere ? 'notRandom' : 'untimed'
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
