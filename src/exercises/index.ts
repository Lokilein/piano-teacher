import type { Category, Exercise, Task } from './types'
import { notesExercise } from './notes/notesExercise'
import { scalesExercise } from './scales/scalesExercise'
import { chordsExercise } from './chords/chordsExercise'
import { intervalsExercise } from './intervals/intervalsExercise'

export * from './types'
export * from './filters'
export { notesExercise, type NoteTask, keyNotesOnPiano } from './notes/notesExercise'
export { scalesExercise, type ScaleTask, scaleInOctave } from './scales/scalesExercise'
export { chordsExercise, type ChordTask } from './chords/chordsExercise'
export { intervalsExercise, type IntervalTask } from './intervals/intervalsExercise'

const EXERCISES: Record<Category, Exercise<any>> = {
  notes: notesExercise,
  scales: scalesExercise,
  chords: chordsExercise,
  intervals: intervalsExercise,
}

export function exerciseFor<T extends Task>(category: Category): Exercise<T> {
  return EXERCISES[category] as Exercise<T>
}
export * from './taskIds'
export * from './programmes'
export * from './sightReading'
