import { type Random, type SelectionMode, type Task, isEarTaskId } from '@/exercises'
import { type TaskStats, isProblem, median } from './statistics'

/** Bounds for weighted random: slow tasks at most this much more likely, fast ones never excluded. */
const MIN_WEIGHT = 0.25
const MAX_WEIGHT = 4

/**
 * Picks the next task. Never repeats the previous one (unless it is the only task).
 * "problems" falls back to all tasks when there are no problem cases left.
 * With several categories (mix) the category is chosen first, so a category with
 * many tasks (notes) does not crowd out one with few (scales).
 */
export function pickNextTask<T extends Task>(
  tasks: readonly T[],
  previousId: string | null,
  mode: SelectionMode,
  stats: ReadonlyMap<string, TaskStats>,
  random: Random,
): T {
  if (tasks.length === 0) throw new Error('Keine Aufgaben für diese Filter.')
  const fresh = tasks.length > 1 ? tasks.filter((t) => t.id !== previousId) : tasks
  const categories = [...new Set(fresh.map((t) => t.category))]
  const category = uniform(categories, random)
  return pickWithinCategory(
    fresh.filter((t) => t.category === category),
    mode,
    stats,
    random,
  )
}

function pickWithinCategory<T extends Task>(
  fresh: readonly T[],
  mode: SelectionMode,
  stats: ReadonlyMap<string, TaskStats>,
  random: Random,
): T {
  if (mode === 'problems') {
    const problems = fresh.filter((t) => isProblem(stats.get(t.id)))
    return uniform(problems.length > 0 ? problems : fresh, random)
  }
  if (mode === 'weighted') return weighted(fresh, taskWeights(fresh, stats), random)
  return uniform(fresh, random)
}

/** Weight relative to the typical task: twice as slow → twice as likely. */
export function taskWeights(tasks: readonly Task[], stats: ReadonlyMap<string, TaskStats>): number[] {
  const typical = median(tasks.map((t) => stats.get(t.id)?.median).filter((m): m is number => m != null))
  return tasks.map((task) => {
    const s = stats.get(task.id)
    // Ear training has no times: recent mistakes or missing data make a task come more often.
    if (isEarTaskId(task.id)) return !s || s.reasons.length > 0 ? MAX_WEIGHT : 1
    if (!s || s.reasons.includes('noData') || s.median === null || typical === null) return MAX_WEIGHT
    const ratio = clamp(s.median / typical, MIN_WEIGHT, MAX_WEIGHT)
    return s.reasons.includes('errors') ? Math.max(ratio, MAX_WEIGHT / 2) : ratio
  })
}

function uniform<T>(items: readonly T[], random: Random): T {
  return items[Math.floor(random() * items.length)]
}

function weighted<T>(items: readonly T[], weights: number[], random: Random): T {
  const total = weights.reduce((a, b) => a + b, 0)
  let point = random() * total
  for (let i = 0; i < items.length; i++) {
    point -= weights[i]
    if (point < 0) return items[i]
  }
  return items[items.length - 1]
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
