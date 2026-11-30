import type { Evaluator, Exercise, NoteInput, Prompt, Random, SelectionMode, Solution, Task } from '@/exercises'
import { type AttemptRecord, localDay } from '@/storage'
import { pickNextTask } from './selection'
import { type ProblemPolicy, type TaskStats, DEFAULT_PROBLEM_POLICY, analyzeCategory } from './statistics'

/** How long the green "correct" feedback stays before the next task appears. */
export const SUCCESS_FEEDBACK_MS = 400

export type SessionPhase = 'running' | 'success' | 'paused' | 'solution'

export interface SessionSnapshot {
  phase: SessionPhase
  task: Task
  prompt: Prompt
  /** Wrong presses for the current task; the clock keeps running. */
  errors: number
  /** True right after a wrong press until the next press. */
  showingError: boolean
  /** Only set in phase "solution". */
  solution: Solution | null
  /** For sequences (scales, melodic intervals): correct notes of the current run. */
  progress: { done: number; total: number } | null
  lastTimeMs: number | null
  completed: number
}

export interface SessionDependencies {
  tasks: readonly Task[]
  exerciseFor: (task: Task) => Exercise
  selection: SelectionMode
  /** Earlier attempts, needed for problem-case selection. */
  history: readonly AttemptRecord[]
  record: (attempt: AttemptRecord) => void | Promise<unknown>
  now: () => number
  schedule: (callback: () => void, ms: number) => void
  random: Random
  policy?: ProblemPolicy
}

/**
 * Runs one practice session: chooses tasks, measures the time from display to
 * the correct input (excluding pauses), counts errors and records attempts.
 * Framework-free; the UI subscribes to snapshots.
 */
export class PracticeSession {
  private readonly history: AttemptRecord[]
  private readonly listeners = new Set<(snapshot: SessionSnapshot) => void>()
  private state!: SessionSnapshot
  private evaluator!: Evaluator
  private shownAt = 0
  private pausedAt = 0
  private pausedTotal = 0
  private stats = new Map<string, TaskStats>()

  constructor(private readonly deps: SessionDependencies) {
    this.history = [...deps.history]
    this.refreshStats()
    this.present(null, 0, null)
  }

  get snapshot(): SessionSnapshot {
    return this.state
  }

  subscribe(listener: (snapshot: SessionSnapshot) => void): () => void {
    this.listeners.add(listener)
    listener(this.state)
    return () => this.listeners.delete(listener)
  }

  handleInput(input: NoteInput): void {
    if (this.state.phase !== 'running') return
    const verdict = this.evaluator.handle(input)
    const progress = this.evaluator.progress?.() ?? null
    if (verdict === 'error') {
      if (this.exercise().timing === 'fromLastError') this.restartClock(input.time)
      this.update({ errors: this.state.errors + 1, showingError: true, progress })
    } else if (verdict === 'success') {
      this.update({ progress })
      this.succeed(Math.max(0, input.time - this.shownAt - this.pausedTotal))
    } else if (input.type === 'on') {
      this.update({ showingError: false, progress })
    }
  }

  private exercise(): Exercise {
    return this.deps.exerciseFor(this.state.task)
  }

  /** The failed run does not count; the new run is timed from the wrong note on. */
  private restartClock(time: number): void {
    this.shownAt = time
    this.pausedTotal = 0
  }

  pause(): void {
    if (this.state.phase !== 'running') return
    this.pausedAt = this.deps.now()
    this.update({ phase: 'paused' })
  }

  resume(): void {
    if (this.state.phase !== 'paused') return
    this.pausedTotal += this.deps.now() - this.pausedAt
    this.update({ phase: 'running' })
  }

  /** "Ungültig": an interruption – nothing is recorded. */
  skipInvalid(): void {
    this.showSolution()
  }

  /** "Weiß ich nicht": recorded as a failed attempt, so the task becomes a problem case. */
  giveUp(): void {
    if (this.state.phase !== 'running' && this.state.phase !== 'paused') return
    this.store({ timeMs: null, gaveUp: true })
    this.showSolution()
  }

  /** Leaves the solution view. */
  continue(): void {
    if (this.state.phase === 'solution') this.next()
  }

  private succeed(timeMs: number): void {
    this.store({ timeMs, gaveUp: false })
    this.update({ phase: 'success', showingError: false, lastTimeMs: timeMs, completed: this.state.completed + 1 })
    this.deps.schedule(() => {
      if (this.state.phase === 'success') this.next()
    }, SUCCESS_FEEDBACK_MS)
  }

  private showSolution(): void {
    if (this.state.phase !== 'running' && this.state.phase !== 'paused') return
    const { task, prompt } = this.state
    this.update({ phase: 'solution', showingError: false, solution: this.deps.exerciseFor(task).solution(task, prompt) })
  }

  private next(): void {
    this.present(this.state.task.id, this.state.completed, this.state.lastTimeMs)
  }

  private present(previousId: string | null, completed: number, lastTimeMs: number | null): void {
    const { tasks, random } = this.deps
    const task = pickNextTask(tasks, previousId, this.deps.selection, this.stats, random)
    const exercise = this.deps.exerciseFor(task)
    const prompt = exercise.present(task, random)
    this.evaluator = exercise.createEvaluator(task, prompt)
    this.shownAt = this.deps.now()
    this.pausedTotal = 0
    this.state = {
      phase: 'running',
      task,
      prompt,
      errors: 0,
      showingError: false,
      solution: null,
      progress: this.evaluator.progress?.() ?? null,
      lastTimeMs,
      completed,
    }
    this.emit()
  }

  private store(result: { timeMs: number | null; gaveUp: boolean }): void {
    const { task, errors } = this.state
    const at = Date.now()
    const attempt: AttemptRecord = {
      taskId: task.id,
      category: task.category,
      ...result,
      errors,
      selection: this.deps.selection,
      at,
      day: localDay(new Date(at)),
    }
    this.history.push(attempt)
    this.refreshStats()
    void this.deps.record(attempt)
  }

  private refreshStats(): void {
    const categories = new Set(this.deps.tasks.map((t) => t.category))
    this.stats = new Map()
    for (const category of categories) {
      const taskIds = this.deps.tasks.filter((t) => t.category === category).map((t) => t.id)
      const attempts = this.history.filter((a) => a.category === category)
      for (const [id, s] of analyzeCategory(attempts, taskIds, this.deps.policy ?? DEFAULT_PROBLEM_POLICY)) {
        this.stats.set(id, s)
      }
    }
  }

  private update(changes: Partial<SessionSnapshot>): void {
    this.state = { ...this.state, ...changes }
    this.emit()
  }

  private emit(): void {
    for (const listener of this.listeners) listener(this.state)
  }
}
