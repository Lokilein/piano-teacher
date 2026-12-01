import type { Step } from './steps'

export type WaitOutcome = 'ignored' | 'partial' | 'step' | 'finished' | 'wrong'

/**
 * Mode "Warten": the piece only moves on when the right keys are pressed. All
 * keys of a step have to be struck, in any order; held keys from the previous
 * step do not disturb (legato). A wrong key is counted, the step stays.
 */
export class WaitEvaluator {
  private index = 0
  private struck = new Set<number>()
  /** Wrong presses per step. */
  readonly errors: number[]

  constructor(readonly steps: readonly Step[]) {
    this.errors = steps.map(() => 0)
  }

  get current(): number {
    return this.index
  }

  get isFinished(): boolean {
    return this.index >= this.steps.length
  }

  /** Keys of the current step already struck. */
  get struckKeys(): ReadonlySet<number> {
    return this.struck
  }

  press(midi: number): WaitOutcome {
    if (this.isFinished) return 'ignored'
    const step = this.steps[this.index]
    if (!step.keys.includes(midi)) {
      this.errors[this.index]++
      return 'wrong'
    }
    this.struck.add(midi)
    if (this.struck.size < step.keys.length) return 'partial'
    this.index++
    this.struck = new Set()
    return this.isFinished ? 'finished' : 'step'
  }

  get totalErrors(): number {
    return this.errors.reduce((a, b) => a + b, 0)
  }
}
