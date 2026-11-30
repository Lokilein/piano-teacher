import type { ChordFunction, Solution } from '@/exercises'
import {
  type NamingSystem,
  chordQualityName,
  chordSymbol,
  degreeName,
  romanNumeral,
  intervalName, inversionName, joinNames, keyName, pitchClassName, pitchName } from '@/theory'

/** Title and note names of the result page, e.g. "1. Umkehrung C-Dur-Akkord" and "E–G–C". */
export function solutionTitle(solution: Solution, naming: NamingSystem): string {
  const label = solution.label
  switch (label.kind) {
    case 'note':
      return label.anyOctave ? pitchClassName(label.pitch, naming) : pitchName(label.pitch, naming)
    case 'scale':
      return `${keyName(label.key, naming)}-Tonleiter`
    case 'chord':
      if (label.quality === 'major' || label.quality === 'minor')
        return `${inversionName(label.inversion)} ${keyName({ tonic: label.root, mode: label.quality }, naming)}-Akkord`
      return `${inversionName(label.inversion)} ${chordSymbol(label.root, label.quality, naming)}`
    case 'interval':
      return `${capitalize(intervalName(label.interval))} ${label.direction === 'up' ? 'aufwärts' : 'abwärts'}`
  }
}

/** Extra lines: what kind of chord and which degree it is ("Stufe I in C-Dur · IV in G-Dur"). */
export function solutionDetails(solution: Solution, naming: NamingSystem): string[] {
  const label = solution.label
  if (label.kind !== 'chord') return []
  const lines: string[] = []
  if (label.quality !== 'major' && label.quality !== 'minor') lines.push(chordQualityName(label.quality))
  lines.push(label.functions.length > 0 ? functionsText(label.functions, naming) : 'Keine Stufe in Dur oder natürlichem Moll')
  return lines
}

export function functionsText(functions: readonly ChordFunction[], naming: NamingSystem): string {
  const [first, ...more] = functions
  return [degreeName(first.degree, first.key, naming), ...more.map((f) => `${romanNumeral(f.degree)} in ${keyName(f.key, naming)}`)].join(' · ')
}

export function solutionNotes(solution: Solution, naming: NamingSystem): string {
  return joinNames(solution.chords.flat(), naming)
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
