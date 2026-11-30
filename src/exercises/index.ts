import type { Category, Exercise, Task } from './types'
import { notesExercise } from './notes/notesExercise'

export * from './types'
export * from './filters'
export { notesExercise, type NoteTask, keyNotesOnPiano } from './notes/notesExercise'

const EXERCISES: Partial<Record<Category, Exercise<any>>> = {
  notes: notesExercise,
}

export function exerciseFor<T extends Task>(category: Category): Exercise<T> {
  const exercise = EXERCISES[category]
  if (!exercise) throw new Error(`Category not implemented yet: ${category}`)
  return exercise as Exercise<T>
}
