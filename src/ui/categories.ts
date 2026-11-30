import type { Category } from '@/exercises'

export const CATEGORY_LABELS: Record<Category, string> = {
  notes: 'Tasten',
  scales: 'Tonleitern',
  chords: 'Akkorde und Umkehrungen',
  intervals: 'Intervalle',
}

export interface CategoryTile {
  category: Category
  description: string
  available: boolean
}

export const CATEGORY_TILES: CategoryTile[] = [
  { category: 'notes', description: 'Einzelne Noten im Schlüssel oder als Name finden', available: true },
  { category: 'scales', description: 'Dur und natürliches Moll, eine Oktave aufwärts', available: false },
  { category: 'chords', description: 'Dur- und Moll-Dreiklänge mit Umkehrungen', available: false },
  { category: 'intervals', description: 'Von der Sekunde bis zur Oktave', available: false },
]
