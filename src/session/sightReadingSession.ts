import { type NoteInput, type Piece, type Step, WaitEvaluator, noteAccuracy, pieceSteps } from '@/exercises'
import type { TimedNote } from '@/theory'
import { AnswerRecording } from './answerRecording'
import { RESULT_INPUT_DELAY_MS } from './practiceSession'

/** "reading": the piece is shown, the clock starts with the first key. */
export type SightReadingPhase = 'reading' | 'playing' | 'result'

export interface SightReadingResult {
  /** 0–100: expected notes against wrong presses. */
  noteAccuracy: number
  errors: number
  expectedNotes: number
  /** From the first key to the last note. */
  timeMs: number
  /** The piece was played on the piano and can be replayed. */
  hasOwnAnswer: boolean
}

export interface SightReadingSnapshot {
  phase: SightReadingPhase
  piece: Piece
  steps: readonly Step[]
  /** Index of the step to play now; steps before it are done. */
  current: number
  /** Keys of the current step already struck. */
  struck: readonly number[]
  /** Wrong presses per step, for colouring the notes. */
  stepErrors: readonly number[]
  errors: number
  /** True right after a wrong key until the next right one. */
  showingError: boolean
  result: SightReadingResult | null
  /** Counts the pieces of this session, so the UI notices a new one. */
  pieceNumber: number
}

export interface SightReadingDependencies {
  generate: () => Piece
  now: () => number
}

/**
 * Sight-reading in mode "Warten": a piece is shown and only moves on with the
 * right keys. Framework-free; the UI subscribes to snapshots.
 */
export class SightReadingSession {
  private readonly listeners = new Set<(snapshot: SightReadingSnapshot) => void>()
  private state!: SightReadingSnapshot
  private evaluator!: WaitEvaluator
  private recording = new AnswerRecording()
  private startedAt = 0
  private resultShownAt = 0

  constructor(private readonly deps: SightReadingDependencies) {
    this.show(deps.generate(), 1)
  }

  get snapshot(): SightReadingSnapshot {
    return this.state
  }

  subscribe(listener: (snapshot: SightReadingSnapshot) => void): () => void {
    this.listeners.add(listener)
    listener(this.state)
    return () => this.listeners.delete(listener)
  }

  handleInput(input: NoteInput): void {
    if (input.type === 'off') {
      this.recording.release(input.midi, input.time)
      return
    }
    if (this.state.phase === 'result') {
      // A late note of the last chord must not skip the result straight away.
      if (input.time - this.resultShownAt >= RESULT_INPUT_DELAY_MS) this.next()
      return
    }
    if (this.state.phase === 'reading') {
      this.startedAt = input.time
      this.state = { ...this.state, phase: 'playing' }
    }
    this.recording.press(input.midi, input.time, input.velocity, input.source === 'piano')
    const outcome = this.evaluator.press(input.midi)
    if (outcome === 'finished') {
      this.recording.finish(input.time)
      this.finish(input.time)
      return
    }
    this.update({
      current: this.evaluator.current,
      struck: [...this.evaluator.struckKeys],
      stepErrors: [...this.evaluator.errors],
      errors: this.evaluator.totalErrors,
      showingError: outcome === 'wrong',
    })
  }

  /** A new piece ("Weiter"). */
  next(): void {
    this.show(this.deps.generate(), this.state.pieceNumber + 1)
  }

  /** The same piece once more. */
  repeat(): void {
    this.show(this.state.piece, this.state.pieceNumber + 1)
  }

  /** "Meine Aufnahme": everything played on the piano, long thinking pauses shortened. */
  answerPerformance(): TimedNote[] {
    return this.recording.hasPianoAnswer ? this.recording.performance(this.deps.now()) : []
  }

  private show(piece: Piece, pieceNumber: number): void {
    const steps = pieceSteps(piece)
    this.evaluator = new WaitEvaluator(steps)
    this.recording = new AnswerRecording()
    this.state = {
      phase: 'reading',
      piece,
      steps,
      current: 0,
      struck: [],
      stepErrors: steps.map(() => 0),
      errors: 0,
      showingError: false,
      result: null,
      pieceNumber,
    }
    this.emit()
  }

  private finish(time: number): void {
    const expectedNotes = this.state.steps.reduce((sum, step) => sum + step.keys.length, 0)
    const errors = this.evaluator.totalErrors
    this.resultShownAt = time
    this.update({
      phase: 'result',
      current: this.state.steps.length,
      struck: [],
      stepErrors: [...this.evaluator.errors],
      errors,
      showingError: false,
      result: {
        noteAccuracy: noteAccuracy(expectedNotes, errors),
        errors,
        expectedNotes,
        timeMs: Math.max(0, time - this.startedAt),
        hasOwnAnswer: this.recording.hasPianoAnswer,
      },
    })
  }

  private update(changes: Partial<SightReadingSnapshot>): void {
    this.state = { ...this.state, ...changes }
    this.emit()
  }

  private emit(): void {
    for (const listener of this.listeners) listener(this.state)
  }
}
