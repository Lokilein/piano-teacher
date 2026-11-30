import { type TaskDescription, parseTaskId } from '@/exercises'
import {
  type NamingSystem,
  chordName,
  degreeChordKindName,
  degreeName,
  intervalName,
  inversionName,
  keyName,
  pitchClassName,
  pitchName,
} from '@/theory'

const CLEF_SHORT = { treble: 'Violin', bass: 'Bass' } as const

/** A short German name for a stored task, e.g. "D-Dur, 1. Umkehrung · Fis4 Bass". */
export function taskTitle(taskId: string, naming: NamingSystem): string {
  const task = parseTaskId(taskId)
  if (!task) return taskId
  if (!task.ear) return title(task, naming)
  return `${title(task, naming)} (Gehör${task.reference ? ', mit Bezugston' : ''})`
}

function title(task: TaskDescription, naming: NamingSystem): string {
  switch (task.category) {
    case 'notes':
      if (task.ear) return task.pitch ? pitchName(task.pitch, naming) : pitchClassName(task.pitchClass, naming)
      return task.pitch ? `${pitchName(task.pitch, naming)} · ${CLEF_SHORT[task.clef!]}` : `${pitchClassName(task.pitchClass, naming)} (Name)`
    case 'scales':
      return keyName(task.key, naming)
    case 'chords': {
      if (task.degree) {
        const kind = degreeChordKindName(task.degree.chordKind)
        return `${degreeName(task.degree.degree, task.degree.key, naming)} (${kind}), ${inversionName(task.inversion)}`
      }
      const name = chordName(task.root, task.quality, task.inversion, naming)
      return task.lowest ? `${name} · ab ${pitchName(task.lowest, naming)} ${CLEF_SHORT[task.clef!]}` : name
    }
    case 'intervals': {
      const start = task.startPitch ? pitchName(task.startPitch, naming) : pitchClassName(task.start, naming)
      const direction = task.direction === 'up' ? 'aufwärts' : 'abwärts'
      const clef = task.clef ? ` ${CLEF_SHORT[task.clef]}` : ''
      const mode = task.playMode === 'harmonic' ? ', harmonisch' : ''
      return `${capitalize(intervalName(task.interval))} ${direction} von ${start}${clef}${mode}`
    }
  }
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
