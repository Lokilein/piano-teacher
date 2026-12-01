import {
  type NoteInput,
  type PerformanceRating,
  type Piece,
  type PlayedNote,
  type Step,
  WaitEvaluator,
  noteAccuracy,
  pieceSteps,
  ratePerformance,
} from '@/exercises'
import { TICKS_PER_QUARTER, type TimedNote, measureTicks, tickMs } from '@/theory'
import { AnswerRecording } from './answerRecording'
import { RESULT_INPUT_DELAY_MS } from './practiceSession'
import { pieceScore } from './sightReadingScores'

/**
 * "wait": moves on only with the right keys.
 * "playThrough": in time with the metronome; every key counts, wrong is wrong.
 */
export type SightReadingMode = 'wait' | 'playThrough'

/**
 * "reading": the piece is shown; in "wait" the first key starts, in "playThrough"
 * a key (or the button) starts the count-in of one measure.
 */
export type SightReadingPhase = 'reading' | 'countIn' | 'playing' | 'result'

export interface SightReadingResult {
  /** 0–100: notes ("Warten") or notes and rhythm ("Durchspielen") in one number. */
  score: number
  /** 0–100. */
  noteAccuracy: number
  /** 0–100; only in "playThrough", and only if something was hit. */
  rhythmAccuracy: number | null
  /** Wrong presses ("wait") or extra keys ("playThrough"). */
  errors: number
  /** Only in "playThrough": expected notes not played. */
  missed: number
  expectedNotes: number
  /** "wait": from the first key to the last note. */
  timeMs: number | null
  /** The piece was played on the piano and can be replayed. */
  hasOwnAnswer: boolean
  /** "playThrough": what was played against what should have been. */
  rating: PerformanceRating | null
}

export interface SightReadingSnapshot {
  mode: SightReadingMode
  phase: SightReadingPhase
  piece: Piece
  bpm: number
  steps: readonly Step[]
  /** "wait": index of the step to play now; steps before it are done. */
  current: number
  /** "wait": keys of the current step already struck. */
  struck: readonly number[]
  /** "wait": wrong presses per step, for colouring the notes. */
  stepErrors: readonly number[]
  errors: number
  /** True right after a wrong key until the next right one. */
  showingError: boolean
  /** "playThrough": time of the first count-in click and of beat 1 of the piece (performance.now() base). */
  countInAt: number | null
  startAt: number | null
  result: SightReadingResult | null
  /** Counts the pieces and repetitions of this session, so the UI notices a new one. */
  pieceNumber: number
  /** Played again with "Nochmal" – no longer at first sight. */
  repeat: boolean
}

/** What is stored when a piece is finished. */
export interface PieceOutcome {
  mode: SightReadingMode
  piece: Piece
  bpm: number
  result: SightReadingResult
  repeat: boolean
  /** performance.now() base. */
  time: number
}

export interface SightReadingDependencies {
  generate: () => Piece
  now: () => number
  mode: SightReadingMode
  /** Quarter notes per minute, for the count-in and the rhythm. */
  bpm: number
  /** Runs a callback later; returns a function that cancels it. */
  schedule: (callback: () => void, ms: number) => () => void
  /** Stores a finished piece. */
  record?: (outcome: PieceOutcome) => void
}

/** Room for the metronome to be set up before its first click. */
export const COUNT_IN_LEAD_MS = 150
/** After the last beat the piece still listens one beat, for a late last note. */
const END_GRACE_BEATS = 1
/**
 * After "Durchspielen" a late hand may still be playing; a key only continues to
 * the next piece after this time.
 */
export const PLAY_THROUGH_RESULT_DELAY_MS = 1500

/**
 * Sight-reading: a piece is shown and played, either waiting for the right keys
 * or in time with the metronome. Framework-free; the UI subscribes to snapshots.
 */
export class SightReadingSession {
  private readonly listeners = new Set<(snapshot: SightReadingSnapshot) => void>()
  private state!: SightReadingSnapshot
  private evaluator!: WaitEvaluator
  private recording = new AnswerRecording()
  private played: PlayedNote[] = []
  private startedAt = 0
  private resultShownAt = 0
  private timers: (() => void)[] = []

  constructor(private readonly deps: SightReadingDependencies) {
    this.show(deps.generate(), 1, false)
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
      const open = this.played.findLast((n) => n.midi === input.midi && n.off === null)
      if (open && this.state.startAt !== null) open.off = input.time - this.state.startAt
      return
    }
    if (this.state.phase === 'result') {
      const delay = this.deps.mode === 'playThrough' ? PLAY_THROUGH_RESULT_DELAY_MS : RESULT_INPUT_DELAY_MS
      // A late note must not skip the result straight away.
      if (input.time - this.resultShownAt >= delay) this.next()
      return
    }
    if (this.deps.mode === 'playThrough') this.handlePlayThrough(input)
    else this.handleWait(input)
  }

  /** "Durchspielen": starts the count-in without touching the piano. */
  begin(): void {
    if (this.deps.mode === 'playThrough' && this.state.phase === 'reading') this.startCountIn(this.deps.now())
  }

  /** A new piece ("Weiter"). */
  next(): void {
    this.show(this.deps.generate(), this.state.pieceNumber + 1, false)
  }

  /** The same piece once more – as often as wanted. */
  repeat(): void {
    this.show(this.state.piece, this.state.pieceNumber + 1, true)
  }

  /** Cancels pending timers; the session is not used any more. */
  dispose(): void {
    this.cancelTimers()
    this.listeners.clear()
  }

  /** "Meine Aufnahme": everything played on the piano, long thinking pauses shortened. */
  answerPerformance(): TimedNote[] {
    return this.recording.hasPianoAnswer ? this.recording.performance(this.deps.now()) : []
  }

  private handleWait(input: NoteInput): void {
    if (this.state.phase === 'reading') {
      this.startedAt = input.time
      this.state = { ...this.state, phase: 'playing' }
    }
    this.recording.press(input.midi, input.time, input.velocity, input.source === 'piano')
    const outcome = this.evaluator.press(input.midi)
    if (outcome === 'finished') {
      this.recording.finish(input.time)
      this.finishWait(input.time)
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

  private handlePlayThrough(input: NoteInput): void {
    // The key that starts the count-in is not part of the piece.
    if (this.state.phase === 'reading') {
      this.startCountIn(input.time)
      return
    }
    this.recording.press(input.midi, input.time, input.velocity, input.source === 'piano')
    this.played.push({ midi: input.midi, on: input.time - this.state.startAt!, off: null })
  }

  private startCountIn(time: number): void {
    const beatMs = tickMs(this.state.bpm) * TICKS_PER_QUARTER
    const countInAt = time + COUNT_IN_LEAD_MS
    const startAt = countInAt + this.state.piece.time.beats * beatMs
    const endAt = startAt + this.state.piece.measures * measureTicks(this.state.piece.time) * tickMs(this.state.bpm) + END_GRACE_BEATS * beatMs
    const now = this.deps.now()
    this.timers.push(
      this.deps.schedule(() => this.update({ phase: 'playing' }), startAt - now),
      this.deps.schedule(() => this.finishPlayThrough(), endAt - now),
    )
    this.update({ phase: 'countIn', countInAt, startAt })
  }

  private show(piece: Piece, pieceNumber: number, repeat: boolean): void {
    this.cancelTimers()
    const steps = pieceSteps(piece)
    this.evaluator = new WaitEvaluator(steps)
    this.recording = new AnswerRecording()
    this.played = []
    this.state = {
      mode: this.deps.mode,
      phase: 'reading',
      piece,
      bpm: this.deps.bpm,
      steps,
      current: 0,
      struck: [],
      stepErrors: steps.map(() => 0),
      errors: 0,
      showingError: false,
      countInAt: null,
      startAt: null,
      result: null,
      pieceNumber,
      repeat,
    }
    this.emit()
  }

  private finishWait(time: number): void {
    const expectedNotes = this.expectedNotes()
    const errors = this.evaluator.totalErrors
    const accuracy = noteAccuracy(expectedNotes, errors)
    this.resultShownAt = time
    this.complete(time, {
      phase: 'result',
      current: this.state.steps.length,
      struck: [],
      stepErrors: [...this.evaluator.errors],
      errors,
      showingError: false,
      result: {
        score: pieceScore({ noteAccuracy: accuracy, rhythmAccuracy: null }, 'wait'),
        noteAccuracy: accuracy,
        rhythmAccuracy: null,
        errors,
        missed: 0,
        expectedNotes,
        timeMs: Math.max(0, time - this.startedAt),
        hasOwnAnswer: this.recording.hasPianoAnswer,
        rating: null,
      },
    })
  }

  private finishPlayThrough(): void {
    this.cancelTimers()
    const now = this.deps.now()
    this.recording.finish(now)
    const rating = ratePerformance(this.state.piece, this.state.bpm, this.played)
    this.resultShownAt = now
    this.complete(now, {
      phase: 'result',
      errors: rating.extra,
      result: {
        score: pieceScore(rating, 'playThrough'),
        noteAccuracy: rating.noteAccuracy,
        rhythmAccuracy: rating.rhythmAccuracy,
        errors: rating.extra,
        missed: rating.missed,
        expectedNotes: this.expectedNotes(),
        timeMs: null,
        hasOwnAnswer: this.recording.hasPianoAnswer,
        rating,
      },
    })
  }

  private complete(time: number, changes: Partial<SightReadingSnapshot> & { result: SightReadingResult }): void {
    this.update(changes)
    const { piece, bpm, repeat, mode } = this.state
    this.deps.record?.({ mode, piece, bpm, result: changes.result, repeat, time })
  }

  private expectedNotes(): number {
    return this.state.steps.reduce((sum, step) => sum + step.keys.length, 0)
  }

  private cancelTimers(): void {
    this.timers.forEach((cancel) => cancel())
    this.timers = []
  }

  private update(changes: Partial<SightReadingSnapshot>): void {
    this.state = { ...this.state, ...changes }
    this.emit()
  }

  private emit(): void {
    for (const listener of this.listeners) listener(this.state)
  }
}
