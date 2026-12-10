import {
  type Answer,
  type Evaluator,
  type Exercise,
  type NoteInput,
  type Progress,
  type Prompt,
  type Question,
  type Random,
  type SelectionMode,
  type Solution,
  type Task,
  isCorrectAnswer,
  solutionKeys,
} from '@/exercises'
import { type TimedNote, transposeOctaves } from '@/theory'
import { type AttemptRecord, localDay } from '@/storage'
import { AnswerRecording } from './answerRecording'
import { pickNextTask } from './selection'
import { type ProblemPolicy, type TaskStats, DEFAULT_PROBLEM_POLICY, analyzeCategory } from './statistics'

/** Without result page: how long the green "correct" feedback stays before the next task. */
export const SUCCESS_FEEDBACK_MS = 400

/**
 * On the result page any piano key continues. Keys pressed right after the
 * result appeared are ignored, so a late note of a rolled chord does not skip it.
 */
export const RESULT_INPUT_DELAY_MS = 500

/**
 * The result page waits until all keys are released, so the last note can ring
 * out. Should a release get lost (e.g. cable pulled), it appears after this time.
 */
export const RELEASE_WAIT_MS = 4000

export type SessionPhase = 'running' | 'success' | 'paused' | 'result'

export type Outcome = 'correct' | 'gaveUp' | 'skipped'

export interface Result {
  outcome: Outcome
  solution: Solution
  /** Only for "correct" and not for ear training, which is not timed. */
  timeMs: number | null
  /** Ear training: only right or wrong counts. */
  ear: boolean
  /** Wrong presses before the outcome. */
  errors: number
  /** Keys that solved the task – shown instead of the textbook octave. */
  playedKeys: number[]
  /** The last run was played on the piano and can be replayed ("Meine Antwort"). */
  hasOwnAnswer: boolean
}

export interface SessionSnapshot {
  phase: SessionPhase
  task: Task
  prompt: Prompt
  /** Set when the task is named by tapping instead of played. */
  question: Question | null
  /** Wrong presses for the current task; the clock keeps running. */
  errors: number
  /** True right after a wrong press until the next press. */
  showingError: boolean
  /** Only set in phase "result". */
  result: Result | null
  /** For sequences, chords and intervals: correct notes of the current run. */
  progress: Progress | null
  lastTimeMs: number | null
  completed: number
  /**
   * Ear training: counts the requests to play the task again after a mistake;
   * the UI plays it whenever the number grows.
   */
  listenAgain: number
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
  /** Show the result page after every task (default) instead of moving on right away. */
  showResult?: boolean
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
  private resultShownAt = 0
  private stats = new Map<string, TaskStats>()
  /** Keys held while the task appeared (e.g. the key that continued); they must not count for it. */
  private staleKeys = new Set<number>()
  private lastHeld: ReadonlySet<number> = new Set()
  private recording = new AnswerRecording()
  /** Solved, but keys are still held: the result page follows once they are released. */
  private pendingResult: { timeMs: number | null; playedKeys: number[] } | null = null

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

  handleInput(raw: NoteInput): void {
    const input = this.withoutStaleKeys(raw)
    if (!input) return
    if (this.state.phase === 'result') {
      // Releasing the last keys still belongs to the answer: it sets how long they ring.
      if (input.type === 'off') this.recording.release(input.midi, input.time)
      else if (input.time - this.resultShownAt >= RESULT_INPUT_DELAY_MS) this.next()
      return
    }
    if (this.pendingResult) {
      if (input.type === 'off') this.recording.release(input.midi, input.time)
      if (input.held.size === 0) this.showPendingResult()
      return
    }
    // Named tasks are answered by tapping; keys only continue on the result page.
    if (this.state.phase !== 'running' || this.state.question) return
    this.record(input)
    const verdict = this.evaluator.handle(input)
    const progress = this.evaluator.progress?.() ?? null
    if (verdict === 'error') {
      this.recording.restartRun(input.type === 'on', input.type === 'on' && (progress?.keys.includes(input.midi) ?? false))
      const listenAgain = this.state.listenAgain + (this.isEar ? 1 : 0)
      this.update({ errors: this.state.errors + 1, showingError: true, progress, listenAgain })
    } else if (verdict === 'success') {
      this.recording.finish(input.time)
      this.update({ progress })
      this.succeed(Math.max(0, input.time - this.shownAt - this.pausedTotal), this.playedKeys(input, progress), input.held)
    } else if (input.type === 'on') {
      this.update({ showingError: false, progress })
    }
  }

  /** Naming: a tapped answer. Wrong answers count as errors; the clock keeps running. */
  answer(answer: Answer): void {
    const { question, phase } = this.state
    if (!question || phase !== 'running') return
    if (!isCorrectAnswer(question, answer)) {
      const listenAgain = this.state.listenAgain + (this.isEar ? 1 : 0)
      this.update({ errors: this.state.errors + 1, showingError: true, listenAgain })
      return
    }
    this.succeed(Math.max(0, this.deps.now() - this.shownAt - this.pausedTotal), [], new Set())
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
    if (!this.isOpen()) return
    this.showResult('skipped', null, [])
  }

  /** "Weiß ich nicht": recorded as a failed attempt, so the task becomes a problem case. */
  giveUp(): void {
    if (!this.isOpen()) return
    this.store({ timeMs: null, gaveUp: true })
    this.showResult('gaveUp', null, [])
  }

  /** "Meine Antwort": the last run as played on the piano; empty if there is none. */
  answerPerformance(): TimedNote[] {
    return this.recording.hasPianoAnswer ? this.recording.performance(this.deps.now()) : []
  }

  /** Leaves the result page (button or computer keyboard). */
  continue(): void {
    if (this.state.phase === 'result') this.next()
  }

  private get isEar(): boolean {
    return this.state.prompt.kind === 'listen'
  }

  private isOpen(): boolean {
    return this.state.phase === 'running' || this.state.phase === 'paused'
  }

  private succeed(measured: number, playedKeys: number[], held: ReadonlySet<number>): void {
    // Ear training is about hearing right, not about speed.
    const timeMs = this.isEar ? null : measured
    this.store({ timeMs, gaveUp: false })
    const lastTimeMs = timeMs ?? this.state.lastTimeMs
    this.state = { ...this.state, showingError: false, lastTimeMs, completed: this.state.completed + 1 }
    if (this.deps.showResult ?? true) {
      if (held.size === 0) {
        this.showResult('correct', timeMs, playedKeys)
        return
      }
      // Green while the keys are still down; switching pages mid-note feels abrupt.
      this.pendingResult = { timeMs, playedKeys }
      this.update({ phase: 'success' })
      const waiting = this.pendingResult
      this.deps.schedule(() => {
        if (this.pendingResult === waiting) this.showPendingResult()
      }, RELEASE_WAIT_MS)
      return
    }
    this.update({ phase: 'success' })
    this.deps.schedule(() => {
      if (this.state.phase === 'success') this.next()
    }, SUCCESS_FEEDBACK_MS)
  }

  private showPendingResult(): void {
    const pending = this.pendingResult
    if (!pending) return
    this.pendingResult = null
    this.showResult('correct', pending.timeMs, pending.playedKeys)
  }

  private showResult(outcome: Outcome, timeMs: number | null, playedKeys: number[]): void {
    const { task, prompt } = this.state
    const solution = inOctaveOf(this.deps.exerciseFor(task).solution(task, prompt), playedKeys)
    this.resultShownAt = this.deps.now()
    const hasOwnAnswer = this.recording.hasPianoAnswer
    const result: Result = { outcome, solution, timeMs, playedKeys, hasOwnAnswer, ear: this.isEar, errors: this.state.errors }
    this.update({ phase: 'result', showingError: false, result })
  }

  /** The keys that solved the task: the completed run, or the keys held together. */
  private playedKeys(input: NoteInput, progress: Progress | null): number[] {
    if (progress && progress.done === progress.total) return progress.keys
    return [...input.held].sort((a, b) => a - b)
  }

  private record(input: NoteInput): void {
    if (input.type === 'on') this.recording.press(input.midi, input.time, input.velocity, input.source === 'piano')
    else this.recording.release(input.midi, input.time)
  }

  /**
   * Hides keys that were already held when the task appeared. Releasing such a key
   * (typically the one that continued from the result page) is ignored altogether:
   * for a chord a released wrong key would otherwise count as an error.
   */
  private withoutStaleKeys(input: NoteInput): NoteInput | null {
    this.lastHeld = input.held
    if (this.staleKeys.delete(input.midi) && input.type === 'off') return null
    if (this.staleKeys.size === 0) return input
    return { ...input, held: new Set([...input.held].filter((key) => !this.staleKeys.has(key))) }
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
    this.recording = new AnswerRecording()
    this.staleKeys = new Set(this.lastHeld)
    this.shownAt = this.deps.now()
    this.pausedTotal = 0
    this.state = {
      phase: 'running',
      task,
      prompt,
      question: task.spelling ? exercise.spellQuestion!(task, prompt) : task.naming ? exercise.question(task, prompt) : null,
      errors: 0,
      showingError: false,
      result: null,
      progress: this.evaluator.progress?.() ?? null,
      lastTimeMs,
      completed,
      listenAgain: 0,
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

/**
 * Tasks asked by name accept any octave; the result shows the octave actually
 * played, if the played keys are the solution shifted by whole octaves.
 */
export function inOctaveOf(solution: Solution, playedKeys: readonly number[]): Solution {
  const expected = solutionKeys(solution).sort((a, b) => a - b)
  const played = [...playedKeys].sort((a, b) => a - b)
  if (played.length !== expected.length || played.length === 0) return solution
  const shift = played[0] - expected[0]
  if (shift === 0 || shift % 12 !== 0 || played.some((key, i) => key - expected[i] !== shift)) return solution
  return { ...solution, chords: solution.chords.map((chord) => chord.map((p) => transposeOctaves(p, shift / 12))) }
}
