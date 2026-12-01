import { describe, expect, it } from 'vitest'
import {
  type Pitch,
  TIME_SIGNATURES,
  chroma,
  diatonicIndex,
  harmonicScalePitchClasses,
  measureTicks,
  midiOf,
  parseKeyId,
  pitchClassId,
  scalePitchClasses,
  timeSignatureId,
} from '@/theory'
import {
  type Hands,
  type Piece,
  type PieceSettings,
  HANDS,
  LEVELS,
  WaitEvaluator,
  generatePiece,
  matchingLevel,
  noteAccuracy,
  pieceSteps,
  piecePerformance,
  seededRandom,
} from './index'
import { generateProgression, triadPitchClasses } from './harmony'
import { generateMeasureRhythm } from './rhythm'

const ALL_TIMES = TIME_SIGNATURES.map(timeSignatureId)

function settings(levelNumber: number, hands: Hands = 'right', overrides: Partial<PieceSettings> = {}): PieceSettings {
  const level = LEVELS.find((l) => l.number === levelNumber)!
  return { measures: 4, timeSignatures: ALL_TIMES, hands, ...level.settings, ...overrides }
}

/** Many pieces per combination: the rules must hold for every random choice, not just one. */
function* pieces(count = 40): Generator<{ piece: Piece; s: PieceSettings }> {
  for (const level of LEVELS) {
    for (const hands of HANDS) {
      for (let seed = 0; seed < count; seed++) {
        const s = settings(level.number, hands, { measures: 1 + (seed % 4) })
        yield { piece: generatePiece(s, seededRandom(seed * 7919 + level.number)), s }
      }
    }
  }
}

const notes = (piece: Piece) => piece.parts.flatMap((part) => part.events.flatMap((e) => e.pitches.map((p) => ({ p, hand: part.hand }))))

describe('harmony', () => {
  it('starts and ends on the tonic and ends with a cadence from three measures', () => {
    const key = parseKeyId('C:major')
    for (let seed = 0; seed < 50; seed++) {
      const random = seededRandom(seed)
      for (const measures of [1, 2, 3, 4]) {
        const progression = generateProgression(key, measures, random)
        expect(progression).toHaveLength(measures)
        expect(progression[measures - 1]).toBe(1)
        if (measures >= 3) {
          expect(progression[0]).toBe(1)
          expect([4, 5]).toContain(progression[measures - 2])
        }
      }
    }
  })

  it('uses the leading tone for the dominant in minor', () => {
    expect(triadPitchClasses(parseKeyId('A:minor'), 5).map(pitchClassId)).toEqual(['E', 'G#', 'B'])
    expect(triadPitchClasses(parseKeyId('A:minor'), 4).map(pitchClassId)).toEqual(['D', 'F', 'A'])
    expect(harmonicScalePitchClasses(parseKeyId('D:minor')).map(pitchClassId).join(' ')).toBe('D E F G A Bb C#')
  })
})

describe('rhythm', () => {
  it('fills every measure exactly, starting on beats, without crossing the middle of 4/4', () => {
    for (const time of TIME_SIGNATURES) {
      for (const level of [1, 2, 3, 4] as const) {
        for (let seed = 0; seed < 100; seed++) {
          const slots = generateMeasureRhythm(time, level, { role: 'melody', first: true, last: true }, seededRandom(seed))
          expect(slots.reduce((sum, s) => sum + s.duration, 0)).toBe(measureTicks(time))
          expect(slots[0].rest).toBe(false)
          expect(slots[slots.length - 1].rest).toBe(false)
          expect(slots[slots.length - 1].duration).toBeGreaterThanOrEqual(4)
          if (time.beats === 4) {
            for (const s of slots) expect(s.duration < 16 && s.tick < 8 && s.tick + s.duration > 8).toBe(false)
          }
        }
      }
    }
  })

  it('uses only the note values of the level', () => {
    const allowed = { 1: [4], 2: [4, 8, 12, 16], 3: [2, 4, 6, 8, 12, 16], 4: [1, 2, 3, 4, 6, 8, 12, 16] }
    for (const level of [1, 2, 3, 4] as const) {
      for (let seed = 0; seed < 100; seed++) {
        const time = TIME_SIGNATURES[seed % 3]
        const slots = generateMeasureRhythm(time, level, { role: 'melody', first: false, last: false }, seededRandom(seed))
        for (const s of slots) expect(allowed[level]).toContain(s.duration)
      }
    }
  })
})

describe('generated pieces', () => {
  it('fill every measure of every part', () => {
    for (const { piece } of pieces()) {
      for (const part of piece.parts) {
        const total = part.events.reduce((sum, e) => sum + e.duration, 0)
        expect(total).toBe(piece.measures * measureTicks(piece.time))
      }
    }
  })

  it('stay within the range of each hand', () => {
    for (const { piece } of pieces()) {
      for (const { p, hand } of notes(piece)) {
        const midi = midiOf(p)
        if (hand === 'right') expect(midi >= 60 && midi <= 84, `${pitchClassId(p)}${p.octave} right`).toBe(true)
        else expect(midi >= 36 && midi <= 64, `${pitchClassId(p)}${p.octave} left`).toBe(true)
      }
    }
  })

  it('use only notes of the key (harmonic minor allowed)', () => {
    for (const { piece } of pieces()) {
      const allowed = new Set([...scalePitchClasses(piece.key), ...harmonicScalePitchClasses(piece.key)].map(pitchClassId))
      for (const { p } of notes(piece)) expect(allowed.has(pitchClassId(p))).toBe(true)
    }
  })

  it('end on the tonic in every hand', () => {
    for (const { piece } of pieces()) {
      for (const part of piece.parts) {
        const last = part.events.findLast((e) => e.pitches.length > 0)!
        expect(last.pitches.some((p) => chroma(p) === chroma(piece.key.tonic))).toBe(true)
      }
    }
  })

  it('put chord tones on the first note of every measure', () => {
    for (const { piece, s } of pieces()) {
      if (s.range === 'single') continue
      for (const part of piece.parts) {
        for (let m = 0; m < piece.measures; m++) {
          const start = m * measureTicks(piece.time)
          const first = part.events.find((e) => e.tick >= start && e.pitches.length > 0)
          if (!first || first.tick >= start + measureTicks(piece.time)) continue
          const chord = triadPitchClasses(piece.key, piece.harmony[m]).map(chroma)
          for (const p of first.pitches) expect(chord).toContain(chroma(p))
        }
      }
    }
  })

  it('move a melody by at most a fifth', () => {
    for (const { piece, s } of pieces()) {
      for (const part of piece.parts) {
        if (s.hands === 'both' && part.hand === 'left') continue
        const top = part.events.filter((e) => e.pitches.length > 0).map((e) => e.pitches[e.pitches.length - 1])
        for (let i = 1; i < top.length; i++) {
          expect(Math.abs(diatonicIndex(top[i]) - diatonicIndex(top[i - 1]))).toBeLessThanOrEqual(4)
        }
      }
    }
  })

  it('keep the single-note level on one key per hand', () => {
    for (const hands of HANDS) {
      const piece = generatePiece(settings(1, hands), seededRandom(3))
      for (const part of piece.parts) {
        const keys = new Set(part.events.flatMap((e) => e.pitches.map(midiOf)))
        expect([...keys]).toEqual([part.hand === 'right' ? 60 : 48])
      }
    }
  })

  it('keep the five-finger level within tonic to fifth', () => {
    for (let seed = 0; seed < 50; seed++) {
      const piece = generatePiece(settings(2, 'both'), seededRandom(seed))
      for (const part of piece.parts) {
        const low = part.hand === 'right' ? 60 : 48
        for (const e of part.events) for (const p of e.pitches) expect(midiOf(p) - low).toBeLessThanOrEqual(7)
      }
    }
  })

  it('add intervals and chords only from the intervals level on, playable by one hand', () => {
    let maxNotes = 0
    for (const { piece, s } of pieces()) {
      for (const part of piece.parts) {
        for (const e of part.events) {
          if (s.texture === 'single') expect(e.pitches.length).toBeLessThanOrEqual(1)
          if (s.texture === 'intervals') expect(e.pitches.length).toBeLessThanOrEqual(2)
          maxNotes = Math.max(maxNotes, e.pitches.length)
          if (e.pitches.length > 1) {
            const span = midiOf(e.pitches[e.pitches.length - 1]) - midiOf(e.pitches[0])
            expect(span).toBeLessThanOrEqual(12)
            expect(span).toBeGreaterThanOrEqual(3)
          }
        }
      }
    }
    expect(maxNotes).toBe(3)
  })

  it('are different each time but reproducible from the seed', () => {
    const s = settings(4, 'both')
    const a = generatePiece(s, seededRandom(1))
    expect(generatePiece(s, seededRandom(1))).toEqual(a)
    expect(generatePiece(s, seededRandom(2))).not.toEqual(a)
  })

  it('never write the awkward augmented second in harmonic minor', () => {
    for (const { piece, s } of pieces()) {
      for (const part of piece.parts) {
        // The leading voice: the bass of an accompaniment, otherwise the top note.
        const bass = s.hands === 'both' && part.hand === 'left'
        const line = part.events.filter((e) => e.pitches.length > 0).map((e) => e.pitches[bass ? 0 : e.pitches.length - 1])
        for (let i = 1; i < line.length; i++) {
          const steps = Math.abs(diatonicIndex(line[i]) - diatonicIndex(line[i - 1]))
          const semitones = Math.abs(midiOf(line[i]) - midiOf(line[i - 1]))
          expect(steps === 1 && semitones === 3).toBe(false)
        }
      }
    }
  })
})

describe('levels', () => {
  it('are recognised from their settings', () => {
    for (const level of LEVELS) expect(matchingLevel(settings(level.number))?.number).toBe(level.number)
    expect(matchingLevel(settings(4, 'right', { rhythm: 4 }))).toBeNull()
  })
})

const p = (letter: Pitch['letter'], octave: number): Pitch => ({ letter, accidental: 0, octave })

const twoHands: Piece = {
  key: parseKeyId('C:major'),
  time: TIME_SIGNATURES[0],
  measures: 1,
  harmony: [1],
  parts: [
    { hand: 'right', clef: 'treble', events: [{ tick: 0, duration: 4, pitches: [p('E', 4)] }, { tick: 4, duration: 4, pitches: [p('C', 4)] }] },
    { hand: 'left', clef: 'bass', events: [{ tick: 0, duration: 4, pitches: [p('C', 3)] }, { tick: 4, duration: 4, pitches: [] }] },
  ],
}

describe('steps and performance', () => {
  it('groups notes of both hands that start together', () => {
    const steps = pieceSteps(twoHands)
    expect(steps.map((s) => s.keys)).toEqual([[48, 64], [60]])
    expect(steps[0].events).toEqual([{ hand: 'right', index: 0 }, { hand: 'left', index: 0 }])
  })

  it('plays the piece at the tempo', () => {
    const notes = piecePerformance(twoHands, 120)
    expect(notes.map((n) => [n.midi, n.startMs])).toEqual([[64, 0], [48, 0], [60, 500]])
  })
})

describe('wait mode', () => {
  it('waits for all keys of a step in any order and counts wrong keys', () => {
    const evaluator = new WaitEvaluator(pieceSteps(twoHands))
    expect(evaluator.press(64)).toBe('partial')
    expect(evaluator.press(62)).toBe('wrong')
    expect(evaluator.current).toBe(0)
    expect(evaluator.press(48)).toBe('step')
    expect(evaluator.press(60)).toBe('finished')
    expect(evaluator.totalErrors).toBe(1)
    expect(evaluator.errors).toEqual([1, 0])
  })

  it('needs a repeated note to be struck again', () => {
    const repeated = pieceSteps({ ...twoHands, parts: [{ ...twoHands.parts[0], events: [0, 4].map((tick) => ({ tick, duration: 4, pitches: [p('C', 4)] })) }] })
    const evaluator = new WaitEvaluator(repeated)
    expect(evaluator.press(60)).toBe('step')
    expect(evaluator.press(60)).toBe('finished')
  })

  it('rates hit notes against wrong presses', () => {
    expect(noteAccuracy(8, 0)).toBe(100)
    expect(noteAccuracy(8, 2)).toBe(80)
    expect(noteAccuracy(0, 0)).toBe(100)
  })
})
