export * from './piece'
export * from './levels'
export * from './steps'
export * from './waitEvaluator'
export * from './rating'
export { generatePiece, keysFor } from './generatePiece'
export { seededRandom } from './random'
export { HAND_RANGES } from './voices'

/**
 * Share of notes hit, in percent: every expected note counts once, every wrong
 * key press counts against it. 100 % = no wrong key at all.
 */
export function noteAccuracy(expectedNotes: number, wrongPresses: number): number {
  if (expectedNotes === 0) return 100
  return Math.round((100 * expectedNotes) / (expectedNotes + wrongPresses))
}
