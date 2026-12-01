import type { PieceSettings } from './piece'

/** The parts of the settings a level fixes; measures, time signature and hands stay my choice. */
export type LevelSettings = Pick<PieceSettings, 'rhythm' | 'range' | 'texture' | 'accidentals' | 'modes'>

export interface Level {
  number: number
  title: string
  settings: LevelSettings
}

type KeyChoice = Pick<LevelSettings, 'accidentals' | 'modes'>
const cOnly = (): KeyChoice => ({ accidentals: [0], modes: ['major'] })
const cAndA = (): KeyChoice => ({ accidentals: [0], modes: ['major', 'minor'] })
const accidentals = (...counts: number[]): KeyChoice => ({ accidentals: counts, modes: ['major', 'minor'] })

/**
 * The ladder from pure rhythm to two hands with chords. Each level adds one thing,
 * so rhythm and reading are learned one after the other.
 */
export const LEVELS: readonly Level[] = [
  { number: 1, title: 'Ein Ton: Viertel und Pausen', settings: { rhythm: 1, range: 'single', texture: 'single', ...cOnly() } },
  { number: 2, title: 'Fünf Töne in C-Dur', settings: { rhythm: 1, range: 'fiveFinger', texture: 'single', ...cOnly() } },
  { number: 3, title: 'Halbe und Ganze', settings: { rhythm: 2, range: 'fiveFinger', texture: 'single', ...cAndA() } },
  { number: 4, title: 'C-Dur und a-Moll', settings: { rhythm: 2, range: 'twoOctaves', texture: 'single', ...cAndA() } },
  { number: 5, title: '1 Vorzeichen', settings: { rhythm: 2, range: 'twoOctaves', texture: 'single', ...accidentals(1) } },
  { number: 6, title: '2 Vorzeichen', settings: { rhythm: 2, range: 'twoOctaves', texture: 'single', ...accidentals(2) } },
  { number: 7, title: 'Intervalle', settings: { rhythm: 2, range: 'twoOctaves', texture: 'intervals', ...accidentals(0, 1, 2) } },
  { number: 8, title: 'Akkorde', settings: { rhythm: 2, range: 'twoOctaves', texture: 'chords', ...accidentals(0, 1, 2) } },
  { number: 9, title: 'Achtel', settings: { rhythm: 3, range: 'twoOctaves', texture: 'chords', ...accidentals(0, 1, 2) } },
  { number: 10, title: 'Sechzehntel', settings: { rhythm: 4, range: 'twoOctaves', texture: 'chords', ...accidentals(0, 1, 2) } },
]

/** The level whose settings are set exactly, or null for my own combination. */
export function matchingLevel(settings: PieceSettings): Level | null {
  const same = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((x) => b.includes(x))
  return (
    LEVELS.find(
      ({ settings: l }) =>
        l.rhythm === settings.rhythm &&
        l.range === settings.range &&
        l.texture === settings.texture &&
        same(l.accidentals, settings.accidentals) &&
        same(l.modes, settings.modes),
    ) ?? null
  )
}
