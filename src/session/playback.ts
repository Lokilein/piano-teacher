import { type Solution, solutionKeys } from '@/exercises'
import { type ChordStyle, type TimedNote, midiOf, performChord, performSteps } from '@/theory'

/**
 * How the solution is played on the result page: a chord first together, then
 * broken, so each note can be heard; everything else note after note as written.
 */
/**
 * Brings a recorded answer to a set loudness: the loudest note gets `level`
 * (0–1) of the full velocity, the others keep their proportion to it. A recording
 * played softly would otherwise be hard to hear when it is played back.
 */
export function atLoudness(notes: readonly TimedNote[], level: number): TimedNote[] {
  const loudest = Math.max(0, ...notes.map((n) => n.velocity))
  if (loudest === 0) return [...notes]
  const factor = (level * MAX_VELOCITY) / loudest
  return notes.map((n) => ({ ...n, velocity: Math.min(MAX_VELOCITY, Math.max(1, Math.round(n.velocity * factor))) }))
}

const MAX_VELOCITY = 127

export function solutionPerformance(solution: Solution, chordStyle: ChordStyle = 'togetherThenBroken'): TimedNote[] {
  const steps = solution.chords.map((chord) => chord.map(midiOf))
  if (steps.length === 1 && steps[0].length > 1) return performChord(solutionKeys(solution), chordStyle)
  return performSteps(steps)
}
