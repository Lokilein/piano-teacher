import type { Solution } from '@/exercises'
import { type NamingSystem, intervalName, inversionName, joinNames, keyName, pitchClassName, pitchName } from '@/theory'

/** Title and note names of the result page, e.g. "1. Umkehrung C-Dur-Akkord" and "E–G–C". */
export function solutionTitle(solution: Solution, naming: NamingSystem): string {
  const label = solution.label
  switch (label.kind) {
    case 'note':
      return label.anyOctave ? pitchClassName(label.pitch, naming) : pitchName(label.pitch, naming)
    case 'scale':
      return `${keyName(label.key, naming)}-Tonleiter`
    case 'chord':
      return `${inversionName(label.inversion)} ${keyName({ tonic: label.root, mode: label.quality }, naming)}-Akkord`
    case 'interval':
      return `${capitalize(intervalName(label.interval))} ${label.direction === 'up' ? 'aufwärts' : 'abwärts'}`
  }
}

export function solutionNotes(solution: Solution, naming: NamingSystem): string {
  return joinNames(solution.chords.flat(), naming)
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
