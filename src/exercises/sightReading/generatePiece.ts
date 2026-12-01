import { type Key, ALL_KEYS, accidentalCount, measureTicks, parseTimeSignature } from '@/theory'
import { type Random, pickRandom } from '../types'
import type { Hand, Part, Piece, PieceEvent, PieceSettings } from './piece'
import { generateProgression, triadPitchClasses } from './harmony'
import { generateMeasureRhythm } from './rhythm'
import { addHarmony, generateVoice, notePool } from './voices'

/** Keys that match the settings; C major if the selection is empty. */
export function keysFor(settings: PieceSettings): Key[] {
  const keys = ALL_KEYS.filter((k) => settings.accidentals.includes(accidentalCount(k)) && settings.modes.includes(k.mode))
  return keys.length > 0 ? keys : [ALL_KEYS.find((k) => k.mode === 'major' && accidentalCount(k) === 0)!]
}

/**
 * Builds a piece in layers – harmony, rhythm, then the notes – so that it is new
 * every time, but every note follows from the key and the chord of its measure.
 */
export function generatePiece(settings: PieceSettings, random: Random): Piece {
  const key = pickRandom(keysFor(settings), random)
  const time = parseTimeSignature(pickRandom(settings.timeSignatures.length > 0 ? settings.timeSignatures : ['4/4'], random))
  const measures = Math.min(4, Math.max(1, settings.measures))
  const harmony = generateProgression(key, measures, random)
  const hands: Hand[] = settings.hands === 'both' ? ['right', 'left'] : [settings.hands]

  const parts = hands.map((hand): Part => {
    // With both hands the left one accompanies; alone it reads a melody in the bass clef.
    const role = settings.hands === 'both' && hand === 'left' ? 'bass' : 'melody'
    const rhythm = Array.from({ length: measures }, (_, m) =>
      generateMeasureRhythm(time, settings.rhythm, { role, first: m === 0, last: m === measures - 1 }, random),
    )
    const notes = generateVoice({ key, time, harmony, hand, range: settings.range, rhythm, role }, random)
    const events: PieceEvent[] = rhythm.flatMap((slots, m) => {
      const pool = notePool(key, harmony[m], hand, settings.range)
      const chord = triadPitchClasses(key, harmony[m])
      return slots.map((slot, i) => {
        const note = notes[m][i]
        return {
          tick: m * measureTicks(time) + slot.tick,
          duration: slot.duration,
          pitches: note ? addHarmony(note, slot, pool, chord, role, settings.texture, random) : [],
        }
      })
    })
    return { hand, clef: hand === 'right' ? 'treble' : 'bass', events }
  })

  return { key, time, measures, harmony, parts }
}
