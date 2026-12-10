import { describe, expect, it } from 'vitest'
import type { AttemptRecord } from '@/storage'
import { analyzeCategory, median, percentile } from './statistics'
import { pickNextTask, taskWeights } from './selection'
import type { Task } from '@/exercises'

let clock = 0
const attempt = (taskId: string, timeMs: number | null, errors = 0): AttemptRecord => ({
  taskId,
  category: 'notes',
  timeMs,
  errors,
  gaveUp: timeMs === null,
  selection: 'random',
  at: clock++,
  day: '2026-11-30',
})
const repeat = (taskId: string, times: number[]) => times.map((t) => attempt(taskId, t))

describe('median and percentile', () => {
  it('computes medians', () => {
    expect(median([3, 1, 2])).toBe(2)
    expect(median([1, 2, 3, 4])).toBe(2.5)
    expect(median([])).toBeNull()
  })

  it('interpolates percentiles', () => {
    expect(percentile([0, 10], 0.7)).toBe(7)
    expect(percentile([5], 0.7)).toBe(5)
  })
})

describe('problem cases', () => {
  const fastTasks = ['a', 'b', 'c', 'd'].flatMap((id) => repeat(id, [1000, 1000, 1000]))

  it('treats tasks with fewer than 3 timed attempts as problem cases', () => {
    const stats = analyzeCategory([...fastTasks, ...repeat('new', [500, 500])], ['new', 'never'])
    expect(stats.get('new')!.reasons).toEqual(['noData'])
    expect(stats.get('never')!.reasons).toEqual(['noData'])
    expect(stats.get('a')!.reasons).toEqual([])
  })

  it('marks tasks slower than the 70th percentile of their category', () => {
    const stats = analyzeCategory([...fastTasks, ...repeat('slow', [5000, 5000, 5000])], [])
    expect(stats.get('slow')!.reasons).toEqual(['slow'])
  })

  it('compares named tasks only with named tasks', () => {
    // Naming is slower here than playing, but within the named tasks none stands out.
    const named = ['name:a', 'name:b', 'name:c'].flatMap((id) => repeat(id, [4000, 4000, 4000]))
    const stats = analyzeCategory([...fastTasks, ...named], [])
    expect(stats.get('name:a')!.reasons).toEqual([])
  })

  it('only uses the last attempts so old beginner times fade out', () => {
    const history = [...fastTasks, ...repeat('improved', [9000, 9000, 9000, 1000, 1000, 1000])]
    const stats = analyzeCategory(history, [], { window: 3, minAttempts: 3, errorWindow: 3, slowPercentile: 0.7 })
    expect(stats.get('improved')!.median).toBe(1000)
    expect(stats.get('improved')!.reasons).toEqual([])
  })

  it('marks tasks with recent errors or give-ups', () => {
    const history = [...fastTasks, attempt('e', 1000, 2), attempt('e', 1000), attempt('e', 1000)]
    expect(analyzeCategory(history, []).get('e')!.reasons).toEqual(['errors'])
    const recovered = [...history, ...repeat('e', [1000, 1000, 1000])]
    expect(analyzeCategory(recovered, []).get('e')!.reasons).toEqual([])
    const gaveUp = [...recovered, attempt('e', null)]
    expect(analyzeCategory(gaveUp, []).get('e')!.reasons).toEqual(['errors'])
  })
})

describe('task selection', () => {
  const tasks: Task[] = ['a', 'b', 'c'].map((id) => ({ id, category: 'notes' }))

  it('never repeats the previous task', () => {
    for (let i = 0; i < 50; i++) {
      expect(pickNextTask(tasks, 'a', 'random', new Map(), Math.random).id).not.toBe('a')
    }
  })

  it('repeats when there is only one task', () => {
    expect(pickNextTask([tasks[0]], 'a', 'random', new Map(), Math.random).id).toBe('a')
  })

  it('picks only problem cases in problem mode, falling back to all', () => {
    const stats = analyzeCategory(
      [...repeat('a', [1000, 1000, 1000]), ...repeat('b', [1000, 1000, 1000]), ...repeat('c', [1000, 1000, 1000])],
      ['a', 'b', 'c'],
    )
    const withProblem = new Map(stats)
    withProblem.set('c', { ...stats.get('c')!, reasons: ['slow'] })
    for (let i = 0; i < 20; i++) expect(pickNextTask(tasks, null, 'problems', withProblem, Math.random).id).toBe('c')
    expect(['a', 'b', 'c']).toContain(pickNextTask(tasks, null, 'problems', stats, Math.random).id)
  })

  it('weights slow tasks higher but never excludes fast ones', () => {
    const stats = analyzeCategory(
      [...repeat('a', [500, 500, 500]), ...repeat('b', [1000, 1000, 1000]), ...repeat('c', [4000, 4000, 4000])],
      [],
    )
    const [a, b, c] = taskWeights(tasks, stats)
    expect(a).toBeGreaterThan(0)
    expect(a).toBeLessThan(b)
    expect(b).toBeLessThan(c)
  })
})

describe('task selection in a mix', () => {
  it('chooses the category first so small categories are not crowded out', () => {
    const tasks: Task[] = [
      ...Array.from({ length: 50 }, (_, i) => ({ id: `note:${i}`, category: 'notes' as const })),
      { id: 'scale:C:major', category: 'scales' as const },
      { id: 'scale:G:major', category: 'scales' as const },
    ]
    let scales = 0
    for (let i = 0; i < 400; i++) {
      if (pickNextTask(tasks, null, 'random', new Map(), Math.random).category === 'scales') scales++
    }
    expect(scales).toBeGreaterThan(140)
    expect(scales).toBeLessThan(260)
  })
})

describe('problem cases in ear training', () => {
  const heard = (taskId: string, errors: number) => ({ ...attempt(taskId, null, errors), gaveUp: false })

  it('counts attempts instead of times and is never "slow"', () => {
    const attempts = [
      ...[0, 0, 0].map((e) => heard('ear:note:C', e)),
      ...[0, 0].map((e) => heard('ear:note:D', e)),
      ...repeat('note:C4:treble', [1000, 1000, 1000]),
      ...repeat('note:D4:treble', [5000, 5000, 5000]),
    ]
    const stats = analyzeCategory(attempts, [])
    expect(stats.get('ear:note:C')!.reasons).toEqual([])
    expect(stats.get('ear:note:D')!.reasons).toEqual(['noData'])
    // The reading tasks are compared among themselves only.
    expect(stats.get('note:D4:treble')!.reasons).toEqual(['slow'])
  })

  it('makes heard tasks with recent mistakes problem cases and weights them higher', () => {
    const attempts = [heard('ear:note:C', 0), heard('ear:note:C', 0), heard('ear:note:C', 2), ...[0, 0, 0].map((e) => heard('ear:note:D', e))]
    const stats = analyzeCategory(attempts, [])
    expect(stats.get('ear:note:C')!.reasons).toEqual(['errors'])
    const tasks: Task[] = [{ id: 'ear:note:C', category: 'notes' }, { id: 'ear:note:D', category: 'notes' }]
    const [c, d] = taskWeights(tasks, stats)
    expect(c).toBeGreaterThan(d)
  })
})
