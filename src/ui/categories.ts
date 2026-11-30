import type { Category } from '@/exercises'

/** A practice page is one category or the mix of several. */
export type PracticeMode = Category | 'mix'

export const CATEGORY_LABELS: Record<PracticeMode, string> = {
  notes: 'Tasten',
  scales: 'Tonleitern',
  chords: 'Akkorde und Umkehrungen',
  intervals: 'Intervalle',
  mix: 'Mix',
}

export interface CategoryTile {
  mode: PracticeMode
  description: string
}

export const CATEGORY_TILES: CategoryTile[] = [
  { mode: 'notes', description: 'Einzelne Noten im Schlüssel oder als Name finden' },
  { mode: 'scales', description: 'Dur und natürliches Moll, eine Oktave aufwärts' },
  { mode: 'chords', description: 'Dreiklänge und Septakkorde, mit Umkehrungen und Stufen' },
  { mode: 'intervals', description: 'Von der Sekunde bis zur Oktave, nacheinander oder zusammen' },
  { mode: 'mix', description: 'Zufällige Mischung aus den gewählten Kategorien' },
]
