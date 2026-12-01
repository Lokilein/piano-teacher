import type { EarLevel, PathStep, Programme } from '@/exercises'
import { type Key, type NamingSystem, keyName } from '@/theory'

interface Text {
  title: string
  description: string
}

export const PATH_STEP_TEXT: Record<PathStep, Text> = {
  notesTreble: { title: 'Töne im Violinschlüssel', description: 'Die Töne der Tonart lesen und finden, als Note und als Name.' },
  notesBass: { title: 'Töne im Bassschlüssel', description: 'Dasselbe im Bassschlüssel, für die linke Hand.' },
  notesBoth: { title: 'Töne in beiden Schlüsseln', description: 'Violin- und Bassschlüssel gemischt.' },
  scale: { title: 'Tonleiter', description: 'Eine Oktave aufwärts, gefragt nach Namen oder nach Vorzeichen.' },
  primaryTriads: { title: 'Hauptdreiklänge', description: 'Die Dreiklänge auf I, IV und V in Grundstellung.' },
  inversions: { title: 'Hauptdreiklänge mit Umkehrungen', description: 'I, IV und V in Grundstellung, 1. und 2. Umkehrung.' },
  degrees: { title: 'Alle Stufen', description: 'Die Dreiklänge auf allen sieben Stufen, auch gefragt als „Stufe II“.' },
  intervals: { title: 'Intervalle', description: 'Leitereigene Intervalle aufwärts: beide Töne gehören zur Tonart.' },
  all: { title: 'Alles gemischt', description: 'Töne, Tonleiter, Akkorde und Intervalle der Tonart durcheinander.' },
}

export const EAR_LEVEL_TEXT: Record<EarLevel, Text> = {
  intervalsWide: { title: 'Weite Intervalle', description: 'Oktave, Quinte und große Terz aufwärts – gut zu unterscheiden. Der Startton wird angezeigt.' },
  intervalsMore: { title: 'Mehr Intervalle', description: 'Dazu Quarte, kleine Terz und große Sekunde.' },
  intervalsUp: { title: 'Alle Intervalle aufwärts', description: 'Von der kleinen Sekunde bis zur Oktave.' },
  notesReference: { title: 'Töne mit Bezugston', description: 'Erst klingt C, dann ein Ton aus C-Dur: Welcher ist es?' },
  intervalsUpDown: { title: 'Intervalle auf- und abwärts', description: 'Alle Intervalle in beide Richtungen.' },
  triadsBroken: { title: 'Dur oder Moll? – gebrochen', description: 'Dreiklänge nacheinander gespielt; der tiefste Ton wird angezeigt.' },
  triadsTogether: { title: 'Dur oder Moll? – zusammen', description: 'Dieselben Dreiklänge, alle Töne auf einmal.' },
  triadInversions: { title: 'Umkehrungen', description: 'Dreiklänge in Grundstellung und Umkehrungen, erst zusammen, dann gebrochen.' },
  scales: { title: 'Tonleitern', description: 'Dur oder Moll? Der Grundton wird angezeigt.' },
  intervalsHarmonic: { title: 'Intervalle zusammen', description: 'Beide Töne klingen gleichzeitig.' },
  degreeChords: { title: 'Akkorde auf allen Stufen', description: 'Auch verminderte Dreiklänge, alle Töne auf einmal.' },
  withoutHint: { title: 'Ohne Hinweis', description: 'Intervalle, Akkorde und Tonleitern gemischt – nur nach Gehör, ohne angezeigten Ton.' },
  absolute: { title: 'Absolutes Hören', description: 'Einzelne Töne ohne Bezugston. Die schwerste Stufe – nur wenige Menschen können das.' },
}

export function programmeTitle(programme: Programme, naming: NamingSystem): string {
  switch (programme.kind) {
    case 'pathStep':
      return `${keyNames(programme.keys, naming)}: ${PATH_STEP_TEXT[programme.step].title}`
    case 'review':
      return reviewTitle(programme.maxAccidentals)
    case 'earLevel':
      return `Gehörbildung: ${EAR_LEVEL_TEXT[programme.level].title}`
  }
}

/** Title and description of a tile on the start page, where the key is already chosen. */
export function tileText(programme: Programme): Text {
  switch (programme.kind) {
    case 'pathStep':
      return PATH_STEP_TEXT[programme.step]
    case 'review':
      return { title: reviewTitle(programme.maxAccidentals), description: 'Alles aus allen Tonarten bis hierher gemischt.' }
    case 'earLevel':
      return EAR_LEVEL_TEXT[programme.level]
  }
}

export function programmeDescription(programme: Programme): string {
  switch (programme.kind) {
    case 'pathStep':
      return PATH_STEP_TEXT[programme.step].description
    case 'review':
      return 'Alles aus allen Tonarten bis hierher gemischt: Töne, Tonleitern, Akkorde und Intervalle.'
    case 'earLevel':
      return EAR_LEVEL_TEXT[programme.level].description
  }
}

export function keyNames(keys: readonly Key[], naming: NamingSystem): string {
  return keys.map((k) => keyName(k, naming)).join(', ')
}

export function reviewTitle(maxAccidentals: number): string {
  if (maxAccidentals === 0) return 'Wiederholung: ohne Vorzeichen'
  return `Wiederholung: bis ${maxAccidentals} Vorzeichen`
}

export function accidentalsLabel(count: number): string {
  if (count === 0) return 'Ohne Vorzeichen'
  return `${count} Vorzeichen`
}
