import { describe, expect, it } from 'vitest'
import type { AttemptRecord } from '@/storage'
import { categoryOverview, dailyChanges, earOnly, evaluateTasks, hitRate, keyHeat, practiceDays, slowestTasks, withoutEar } from './evaluation'

let at = 0
function attempt(day: string, taskId: string, timeMs: number | null, extra: Partial<AttemptRecord> = {}): AttemptRecord {
  return {
    taskId,
    category: taskId.startsWith('note') ? 'notes' : 'chords',
    timeMs,
    errors: 0,
    gaveUp: timeMs === null,
    selection: 'random',
    at: at++,
    day,
    ...extra,
  }
}

const attempts = [
  attempt('2026-11-01', 'note:C4:treble', 1000),
  attempt('2026-11-01', 'note:C4:treble', 3000),
  attempt('2026-11-01', 'note:D4:treble', 2000, { errors: 2 }),
  // A gap of days without practice.
  attempt('2026-11-20', 'note:C4:treble', 500),
  attempt('2026-11-20', 'note:D4:treble', null),
  attempt('2026-11-20', 'note:C', 800),
  attempt('2026-11-20', 'note:B#3:bass', 1200, { selection: 'problems' }),
  attempt('2026-11-20', 'chord:C:major:inv0', 4000),
]
const notes = attempts.filter((a) => a.category === 'notes')

describe('evaluation', () => {
  it('uses practice days only, skipping days without practice', () => {
    expect(practiceDays(attempts)).toEqual(['2026-11-01', '2026-11-20'])
  })

  it('compares each day with the usual time of every task', () => {
    // Only C4 has three timed attempts (median 1000); the other tasks have no usual time yet.
    expect(dailyChanges(notes)).toEqual([
      { day: '2026-11-01', change: 1, count: 2 },
      { day: '2026-11-20', change: -0.5, count: 1 },
    ])
  })

  it('does not make a day of slow tasks look slow', () => {
    const fast = (day: string, ms: number) => attempt(day, 'note:C4:treble', ms)
    const slow = (day: string, ms: number) => attempt(day, 'note:F#5:treble', ms)
    const random = [...Array(10)].map(() => fast('2026-12-01', 1000)).concat([...Array(4)].map(() => slow('2026-12-01', 4000)))
    // Problem cases: mostly the slow task, and it went faster than usual.
    const problems = [fast('2026-12-02', 1000), fast('2026-12-02', 1000)].concat([...Array(3)].map(() => slow('2026-12-02', 3000)))
    const [first, second] = dailyChanges([...random, ...problems])
    expect(first.change).toBe(0)
    expect(second.change).toBeCloseTo(-0.25, 5)
  })

  it('summarises a category: today against usual', () => {
    const overview = categoryOverview('notes', attempts, '2026-11-20')
    expect(overview).toMatchObject({
      hasData: true,
      today: 'compared',
      change: -0.5,
      medianToday: 800,
      medianOverall: 1100,
      trend: [1, -0.5],
    })
    expect(categoryOverview('scales', attempts, '2026-11-20')).toMatchObject({ hasData: false, today: 'notPractised', change: null, trend: [] })
  })

  it('shows today as not practised instead of falling back to the latest practice day', () => {
    const overview = categoryOverview('notes', attempts, '2026-11-22')
    expect(overview).toMatchObject({ hasData: true, today: 'notPractised', change: null, medianToday: null, medianOverall: 1100 })
  })

  it('counts problem-case practice like any other', () => {
    const today = '2026-11-25'
    const problemsOnly = [...attempts, attempt(today, 'note:C4:treble', 900, { selection: 'problems' })]
    expect(categoryOverview('notes', problemsOnly, today)).toMatchObject({ today: 'compared', medianToday: 900 })
  })

  it('tells why today has no comparison although I practised', () => {
    const today = '2026-11-25'
    const gaveUpOnly = [...attempts, attempt(today, 'note:C4:treble', null)]
    expect(categoryOverview('notes', gaveUpOnly, today).today).toBe('untimed')
    const earOnlyToday = [...attempts, attempt(today, 'ear:note:C:ref', null, { category: 'notes', gaveUp: false })]
    expect(categoryOverview('notes', earOnlyToday, today).today).toBe('untimed')
    const newTaskOnly = [...attempts, attempt(today, 'note:E4:treble', 900)]
    expect(categoryOverview('notes', newTaskOnly, today)).toMatchObject({ today: 'noReference', change: null, medianToday: 900 })
  })

  it('evaluates tasks with median, 70th percentile and error rate, sorted by change', () => {
    const tasks = evaluateTasks(notes, '2026-11-20')
    expect(tasks.map((t) => t.taskId)).toEqual(['note:C4:treble', 'note:C', 'note:B#3:bass', 'note:D4:treble'])
    const [c4] = tasks
    expect(c4.overall).toMatchObject({ median: 1000, attempts: 3, errorRate: 0 })
    expect(c4.overall.p70).toBeCloseTo(1800)
    expect(c4.day).toMatchObject({ median: 500, attempts: 1 })
    expect(c4.change).toBe(-0.5)
    const d4 = tasks.find((t) => t.taskId === 'note:D4:treble')!
    expect(d4.overall.errorRate).toBe(1)
    expect(d4.day).toMatchObject({ median: null, errorRate: 1 })
    expect(d4.change).toBeNull()
  })

  it('lists the slowest tasks first', () => {
    expect(slowestTasks(evaluateTasks(notes, null)).map((t) => t.taskId)).toEqual([
      'note:D4:treble',
      'note:B#3:bass',
      'note:C4:treble',
      'note:C',
    ])
  })

  it('maps note tasks to piano keys (B#3 is the key C4) and name tasks to pitch classes', () => {
    const heat = keyHeat(notes)
    expect(heat.byKey.get(60)).toBe(1100) // C4: 1000, 3000, 500 plus B#3 (same key): 1200
    expect(heat.byKey.has(62)).toBe(true)
    expect(heat.byPitchClass.get(0)).toBe(800)
  })
})

describe('evaluation of ear training', () => {
  const heard = (day: string, taskId: string, errors: number, gaveUp = false): AttemptRecord => ({
    taskId,
    category: 'notes',
    timeMs: null,
    errors,
    gaveUp,
    selection: 'random',
    at: at++,
    day,
  })
  const earAttempts = [
    heard('2026-11-19', 'ear:note:C', 0),
    heard('2026-11-19', 'ear:note:C', 1),
    heard('2026-11-20', 'ear:note:D', 0),
    heard('2026-11-20', 'ear:note:D', 0, true),
  ]

  it('separates heard from read attempts', () => {
    const mixed = [...attempts, ...earAttempts]
    expect(earOnly(mixed)).toEqual(earAttempts)
    expect(withoutEar(mixed)).toEqual(attempts)
  })

  it('counts the share right at the first go', () => {
    expect(hitRate(earAttempts)).toBe(0.5)
    expect(hitRate([])).toBeNull()
  })

  it('shows the hit rate on the category tile without touching the times', () => {
    const overview = categoryOverview('notes', [...attempts, ...earAttempts], '2026-11-20')
    expect(overview.ear).toEqual({ today: 0.5, overall: 0.5 })
    expect(overview.medianOverall).toBe(categoryOverview('notes', attempts, '2026-11-20').medianOverall)
    expect(categoryOverview('notes', attempts, '2026-11-20').ear).toBeNull()
  })
})
