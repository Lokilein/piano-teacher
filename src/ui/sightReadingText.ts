import type { Hands, NoteRange, RhythmLevel, Texture } from '@/exercises'

export const HANDS_LABELS: Record<Hands, string> = { right: 'Rechte Hand', left: 'Linke Hand', both: 'Beide Hände' }

export const RHYTHM_LABELS: Record<RhythmLevel, string> = {
  1: 'Viertel und Pausen',
  2: '+ Halbe und Ganze',
  3: '+ Achtel',
  4: '+ Sechzehntel',
}

export const RANGE_LABELS: Record<NoteRange, string> = {
  single: 'Ein Ton',
  fiveFinger: 'Fünf Töne',
  twoOctaves: 'Zwei Oktaven',
}

export const TEXTURE_LABELS: Record<Texture, string> = {
  single: 'Einzeltöne',
  intervals: '+ Intervalle',
  chords: '+ Akkorde',
}
