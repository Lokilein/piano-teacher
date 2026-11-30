import { type Solution, solutionKeys } from '@/exercises'
import { type ChordStyle, type TimedNote, midiOf, performChord, performSteps } from '@/theory'

/**
 * How the solution is played on the result page: a chord first together, then
 * broken, so each note can be heard; everything else note after note as written.
 */
export function solutionPerformance(solution: Solution, chordStyle: ChordStyle = 'togetherThenBroken'): TimedNote[] {
  const steps = solution.chords.map((chord) => chord.map(midiOf))
  if (steps.length === 1 && steps[0].length > 1) return performChord(solutionKeys(solution), chordStyle)
  return performSteps(steps)
}
