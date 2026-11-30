import {
  ALL_KEYS,
  type ChordQuality,
  type Pitch,
  type PitchClass,
  DEGREES,
  DEGREE_CHORD_KINDS,
  chroma,
  diatonicChord,
  midiOf,
  pitchClassId,
  samePitchClass,
  scalePitchClasses,
  signatureFifths,
  letterIndex,
} from '@/theory'
import type { ChordFunction } from '@/exercises'

/** Every tonic that occurs in a key, in chromatic order: C, Cis, Des, D … */
export function rootOptions(): PitchClass[] {
  const unique = new Map<string, PitchClass>()
  for (const key of ALL_KEYS) unique.set(pitchClassId(key.tonic), key.tonic)
  return [...unique.values()].sort((a, b) => chroma(a) - chroma(b) || b.accidental - a.accidental)
}

/** In which keys a chord is a degree chord – the same chord has different jobs in different keys. */
export function chordFunctions(root: PitchClass, quality: ChordQuality): ChordFunction[] {
  const result: ChordFunction[] = []
  const keys = [...ALL_KEYS].sort((a, b) => Math.abs(signatureFifths(a)) - Math.abs(signatureFifths(b)))
  for (const key of keys)
    for (const degree of DEGREES)
      for (const kind of DEGREE_CHORD_KINDS) {
        const chord = diatonicChord(key, degree, kind)
        if (chord && chord.quality === quality && samePitchClass(chord.root, root)) result.push({ key, degree })
      }
  return result.sort((a, b) => a.degree - b.degree || (a.key.mode === b.key.mode ? 0 : a.key.mode === 'major' ? -1 : 1))
}

/** "Ganzton"/"Halbton" steps between neighbouring notes of a scale. */
export function scaleSteps(pitches: readonly Pitch[]): ('G' | 'H' | '?')[] {
  return pitches.slice(1).map((p, i) => {
    const semitones = midiOf(p) - midiOf(pitches[i])
    return semitones === 2 ? 'G' : semitones === 1 ? 'H' : '?'
  })
}

/** One octave upwards from the tonic, placed in a readable octave for the clef. */
export function scaleInClef(pitchClasses: readonly PitchClass[], treble: boolean): Pitch[] {
  const startOctave = treble ? 4 : letterIndex(pitchClasses[0].letter) >= letterIndex('E') ? 2 : 3
  let octave = startOctave
  return [...pitchClasses, pitchClasses[0]].map((pc, i, all) => {
    if (i > 0 && letterIndex(pc.letter) <= letterIndex(all[i - 1].letter)) octave++
    return { ...pc, octave }
  })
}

export { scalePitchClasses }
