import {
  type Degree,
  type Key,
  type Pitch,
  type PitchClass,
  type TimeSignature,
  DURATIONS,
  chroma,
  diatonicIndex,
  isStrongBeat,
  midiOf,
  pitchForMidi,
  samePitchClass,
  scalePitchesOnPiano,
} from '@/theory'
import type { Random } from '../types'
import type { Hand, NoteRange, Texture } from './piece'
import { type Weighted, pickWeighted } from './random'
import { scaleFor, triadPitchClasses } from './harmony'
import type { RhythmSlot } from './rhythm'

/** Two octaves per hand, meeting at middle C. */
export const HAND_RANGES: Record<Hand, { low: number; high: number }> = {
  right: { low: 60, high: 84 },
  left: { low: 36, high: 60 },
}

/**
 * The five-finger position of the left hand may reach up to E4, so that e.g. G3–D4
 * is used instead of the rather low G2–D3.
 */
const LEFT_FIVE_FINGER_TOP = 64
const FIFTH = 7

/** The tonic the hand rests on in the single-note and five-finger ranges. */
export function homeTonic(key: Key, hand: Hand): Pitch {
  const c = chroma(key.tonic)
  if (hand === 'right') {
    return pitchForMidi(60 + c, key.tonic)
  }
  let midi = 48 + c
  while (midi + FIFTH > LEFT_FIVE_FINGER_TOP) midi -= 12
  return pitchForMidi(midi, key.tonic)
}

/** The notes a hand may use over a chord, low to high. */
export function notePool(key: Key, degree: Degree, hand: Hand, range: NoteRange): Pitch[] {
  const scale = scaleFor(key, degree)
  const tonic = homeTonic(key, hand)
  const pitches = scalePitchesOnPiano(scale)
  if (range === 'single') return [tonic]
  if (range === 'fiveFinger') {
    const start = diatonicIndex(tonic)
    return pitches.filter((p) => diatonicIndex(p) >= start && diatonicIndex(p) <= start + 4)
  }
  const { low, high } = HAND_RANGES[hand]
  return pitches.filter((p) => midiOf(p) >= low && midiOf(p) <= high)
}

export interface VoiceInput {
  key: Key
  time: TimeSignature
  harmony: Degree[]
  hand: Hand
  range: NoteRange
  /** Per measure, the rhythm of this voice. */
  rhythm: RhythmSlot[][]
  /** "bass": only chord tones, the root on the downbeat – the accompaniment of the other hand. */
  role: 'melody' | 'bass'
}

const contains = (pcs: readonly PitchClass[], p: Pitch) => pcs.some((pc) => samePitchClass(pc, p))
const steps = (a: Pitch, b: Pitch) => Math.abs(diatonicIndex(a) - diatonicIndex(b))
/** F–G♯ in harmonic minor: a step on the staff that sounds like a third – awkward to sing and to read. */
const isAugmentedSecond = (a: Pitch, b: Pitch) => steps(a, b) === 1 && Math.abs(midiOf(a) - midiOf(b)) === 3

/** Melodies move mostly by step; leaps larger than a fifth are left out. */
const MELODY_WEIGHTS = [1.2, 6, 3, 1, 0.6]
/** The bass jumps between chord tones; up to an octave. */
const BASS_WEIGHTS = [1.5, 0, 3, 2, 3, 0, 0, 2]

/**
 * Chooses the main note of every slot (null for rests). Chord tones stand on
 * strong beats and long notes; in between any scale note, but a note outside the
 * chord is reached and left by step, so the harmony stays clear.
 */
export function generateVoice(input: VoiceInput, random: Random): (Pitch | null)[][] {
  // The rules are local; near the edge of the range the way to the final tonic can
  // still need a big leap. Such a voice is simply drawn again.
  let voice = drawVoice(input, random)
  for (let attempt = 1; attempt < MAX_TRIES && !isSmooth(voice, input.role); attempt++) voice = drawVoice(input, random)
  return voice
}

const MAX_TRIES = 30
const MAX_MELODY_STEPS = 4

function isSmooth(voice: (Pitch | null)[][], role: 'melody' | 'bass'): boolean {
  const notes = voice.flat().filter((p): p is Pitch => p !== null)
  return notes.every((p, i) => {
    if (i === 0) return true
    if (isAugmentedSecond(notes[i - 1], p)) return false
    return role === 'bass' || steps(notes[i - 1], p) <= MAX_MELODY_STEPS
  })
}

function drawVoice(input: VoiceInput, random: Random): (Pitch | null)[][] {
  const result: (Pitch | null)[][] = []
  let previous: Pitch | null = null
  let previousWasChordTone = true
  const lastMeasure = input.rhythm.length - 1

  input.rhythm.forEach((slots, measure) => {
    const degree = input.harmony[measure]
    const pool = notePool(input.key, degree, input.hand, input.range)
    const chord = triadPitchClasses(input.key, degree)
    const chordPool = pool.filter((p) => contains(chord, p))
    const lastNote = slots.findLastIndex((s) => !s.rest)
    let firstInMeasure = true

    result.push(
      slots.map((slot, index) => {
        if (slot.rest) return null
        const isFinal = measure === lastMeasure && index === lastNote
        const strong = firstInMeasure || isStrongBeat(slot.tick, input.time) || slot.duration >= DURATIONS.half
        firstInMeasure = false

        let candidates = isFinal
          ? pool.filter((p) => samePitchClass(p, input.key.tonic))
          : strong || input.role === 'bass'
            ? chordPool
            : pool
        if (candidates.length === 0) candidates = pool

        const chosen = choose(candidates, previous, previousWasChordTone, chord, input, strong, random)
        previousWasChordTone = contains(chord, chosen)
        previous = chosen
        return chosen
      }),
    )
  })
  return result
}

function choose(
  candidates: Pitch[],
  previous: Pitch | null,
  previousWasChordTone: boolean,
  chord: PitchClass[],
  input: VoiceInput,
  downbeat: boolean,
  random: Random,
): Pitch {
  if (previous === null) return pickWeighted(startWeights(candidates, chord, input), random) ?? candidates[0]
  const weights = input.role === 'bass' ? BASS_WEIGHTS : MELODY_WEIGHTS
  const options = candidates.map((p) => {
    const distance = steps(previous, p)
    let weight = weights[distance] ?? 0
    if (isAugmentedSecond(previous, p)) weight = 0
    // A note outside the chord is resolved by step …
    if (!previousWasChordTone && distance !== 1) weight *= 0.02
    // … and approached by step.
    if (!contains(chord, p) && distance !== 1) weight = 0
    // The bass marks the harmony with the root on the downbeat.
    if (input.role === 'bass' && downbeat && samePitchClass(p, chord[0])) weight *= 4
    return { value: p, weight }
  })
  return pickWeighted(options, random) ?? nearest(candidates, previous)
}

/** The first note: root or third of the chord, near the middle of the range. */
function startWeights(candidates: Pitch[], chord: PitchClass[], input: VoiceInput): Weighted<Pitch>[] {
  const middle = (midiOf(candidates[0]) + midiOf(candidates[candidates.length - 1])) / 2
  return candidates.map((p) => {
    const closeness = 1 / (1 + Math.abs(midiOf(p) - middle) / 4)
    const root = samePitchClass(p, chord[0]) ? (input.role === 'bass' ? 6 : 2) : 1
    return { value: p, weight: closeness * root }
  })
}

function nearest(candidates: Pitch[], to: Pitch): Pitch {
  return candidates.reduce((best, p) => (Math.abs(midiOf(p) - midiOf(to)) < Math.abs(midiOf(best) - midiOf(to)) ? p : best))
}

/** Second notes are added only on notes long enough to read and grab: a quarter or more. */
const MIN_HARMONY_DURATION = DURATIONS.quarter
const INTERVAL_CHANCE = 0.4
const CHORD_CHANCE = 0.35
/** A harmonic interval within a hand: from a third up to a sixth. */
const MIN_INTERVAL = 3
const MAX_INTERVAL = 9

/**
 * Turns a single note into an interval or closed triad, built from chord tones,
 * so that it always fits the harmony. The melody keeps its note on top, the bass
 * at the bottom. Returns the note alone if nothing fits the hand's range.
 */
export function addHarmony(
  note: Pitch,
  slot: RhythmSlot,
  pool: Pitch[],
  chord: PitchClass[],
  role: 'melody' | 'bass',
  texture: Texture,
  random: Random,
): Pitch[] {
  if (texture === 'single' || slot.duration < MIN_HARMONY_DURATION || !contains(chord, note)) return [note]
  const roll = random()
  if (texture === 'chords' && roll < CHORD_CHANCE) {
    const triad = closedTriad(note, pool, chord, role)
    if (triad) return triad
  }
  if (roll < CHORD_CHANCE + INTERVAL_CHANCE) {
    const partners = pool.filter((p) => {
      const distance = role === 'melody' ? midiOf(note) - midiOf(p) : midiOf(p) - midiOf(note)
      return contains(chord, p) && distance >= MIN_INTERVAL && distance <= MAX_INTERVAL
    })
    if (partners.length > 0) {
      const partner = partners[Math.floor(random() * partners.length)]
      return role === 'melody' ? [partner, note] : [note, partner]
    }
  }
  return [note]
}

/** The closed triad with the note on top (melody) or at the bottom (bass), if the range allows it. */
function closedTriad(note: Pitch, pool: Pitch[], chord: PitchClass[], role: 'melody' | 'bass'): Pitch[] | null {
  const index = pool.findIndex((p) => midiOf(p) === midiOf(note))
  const window = role === 'melody' ? pool.slice(Math.max(0, index - 4), index + 1) : pool.slice(index, index + 5)
  const tones = window.filter((p) => contains(chord, p))
  return tones.length === 3 && steps(tones[0], tones[2]) === 4 ? tones : null
}
