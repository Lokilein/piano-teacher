import type { ChordQuality, IntervalName, Mode } from '@/theory'

/**
 * Short rules of thumb for the reference page. Kept as data in one place, so the
 * wording can be refined without touching the components.
 */

export const SCALE_TIPS: Record<Mode, string[]> = {
  major: [
    'Halbtöne liegen zwischen Ton 3–4 und 7–8, alles andere sind Ganztöne.',
    'Vom Grundton aus sind alle Intervalle der Dur-Tonleiter groß oder rein.',
    'Die parallele Moll-Tonart beginnt auf Ton 6 (C-Dur → a-Moll) und hat dieselben Vorzeichen.',
  ],
  minor: [
    'Halbtöne liegen zwischen Ton 2–3 und 5–6.',
    'Gleiche Töne wie die parallele Dur-Tonart, nur ab Ton 6 der Dur-Tonleiter gespielt (a-Moll = C-Dur ab A).',
    'Die Dur-Tonart dazu liegt eine kleine Terz höher (a-Moll → C-Dur).',
  ],
}

export const KEY_SIGNATURE_TIPS = [
  'Kreuz-Reihenfolge: Fis, Cis, Gis, Dis, Ais, Eis, His – „Geh Du Alter Esel, Hole Fische“ nennt die Dur-Tonarten dazu (G, D, A, E, H, Fis).',
  'Kreuz-Tonart: letztes Kreuz + Halbton = Dur-Grundton (Fis → G-Dur, Cis → D-Dur).',
  'B-Reihenfolge ist die Kreuz-Reihenfolge rückwärts: B, Es, As, Des, Ges, Ces, Fes.',
  'B-Tonart: das vorletzte B ist der Dur-Grundton (B, Es, As → Es-Dur). Nur ein B = F-Dur.',
]

export interface ChordInfo {
  /** How the chord is built, in thirds. */
  formula: string
  /** How to derive it from a chord you already know. */
  derive?: string
  tip?: string
}

export const CHORD_INFO: Record<ChordQuality, ChordInfo> = {
  major: {
    formula: 'Grundton + große Terz (4 Halbtöne) + kleine Terz (3)',
    tip: 'Auf weißen Tasten: C, F und G sind Dur.',
  },
  minor: {
    formula: 'Grundton + kleine Terz (3 Halbtöne) + große Terz (4)',
    derive: 'Dur-Akkord mit Terz einen Halbton tiefer',
    tip: 'Auf weißen Tasten: d, e und a sind Moll.',
  },
  diminished: {
    formula: 'Grundton + kleine Terz + kleine Terz',
    derive: 'Moll-Akkord mit Quinte einen Halbton tiefer',
    tip: 'Klingt gespannt; auf weißen Tasten nur H–D–F (Stufe VII in C-Dur).',
  },
  augmented: {
    formula: 'Grundton + große Terz + große Terz',
    derive: 'Dur-Akkord mit Quinte einen Halbton höher',
    tip: 'Teilt die Oktave in drei gleiche Teile – es gibt nur vier verschiedene. Kommt erst im harmonischen Moll als Stufe vor (III in a-Moll: C–E–Gis).',
  },
  maj7: {
    formula: 'Grundton + große Terz + kleine Terz + große Terz',
    derive: 'Dur-Akkord + große Septime (ein Halbton unter dem oberen Grundton)',
    tip: 'Steht auf Stufe I und IV in Dur.',
  },
  dom7: {
    formula: 'Grundton + große Terz + kleine Terz + kleine Terz',
    derive: 'Dur-Akkord + kleine Septime (ein Ganzton unter dem oberen Grundton)',
    tip: 'Steht auf Stufe V und will zur I: G7 → C-Dur. Nur dieser Septakkord heißt einfach „7“.',
  },
  min7: {
    formula: 'Grundton + kleine Terz + große Terz + kleine Terz',
    derive: 'Moll-Akkord + kleine Septime (ein Ganzton unter dem oberen Grundton)',
    tip: 'Steht in Dur auf Stufe II, III und VI.',
  },
  halfdim7: {
    formula: 'Grundton + kleine Terz + kleine Terz + große Terz',
    derive: 'verminderter Akkord + kleine Septime',
    tip: 'Steht auf Stufe VII in Dur und auf II in Moll (Hm7♭5 = H–D–F–A).',
  },
  sus2: {
    formula: 'Grundton + große Sekunde + reine Quinte',
    derive: 'Dur- oder Moll-Akkord, Terz durch die Sekunde ersetzt',
    tip: 'Ohne Terz weder Dur noch Moll – klingt offen und will meist zur Terz zurück.',
  },
  sus4: {
    formula: 'Grundton + reine Quarte + reine Quinte',
    derive: 'Dur- oder Moll-Akkord, Terz durch die Quarte ersetzt',
    tip: 'Typisch als Vorhalt: Csus4 → C-Dur, G7sus4 → G7.',
  },
}

export const INVERSION_TIPS = [
  '1. Umkehrung: Terz unten. 2. Umkehrung: Quinte unten. 3. Umkehrung (nur Septakkorde): Septime unten.',
  'Grundton finden: Bei einem Dreiklang in Umkehrung ist er der obere Ton der Quarte (E–G–C: Quarte G–C → C).',
  'In enger Lage liegen die Töne so dicht wie möglich, keiner doppelt.',
]

export const DEGREE_TIPS: Record<Mode, string[]> = {
  major: [
    'Dreiklänge in Dur: Dur – Moll – Moll – Dur – Dur – Moll – vermindert. Das gilt in jeder Dur-Tonart.',
    'Septakkorde in Dur: maj7 – m7 – m7 – maj7 – 7 – m7 – m7♭5.',
    'Stufenakkord bilden: vom Stufenton aus jeden zweiten Ton der Tonleiter nehmen (Terz auf Terz).',
    'Hauptstufen I, IV, V (Tonika, Subdominante, Dominante) enthalten zusammen alle Töne der Tonleiter.',
  ],
  minor: [
    'Dreiklänge in Moll: Moll – vermindert – Dur – Moll – Moll – Dur – Dur.',
    'Septakkorde in Moll: m7 – m7♭5 – maj7 – m7 – m7 – maj7 – 7.',
    'Dieselben Akkorde wie in der parallelen Dur-Tonart, nur von Ton 6 aus gezählt: III in a-Moll = I in C-Dur.',
    'Hauptstufen i, iv, v sind hier alle Moll (im natürlichen Moll).',
  ],
}

export interface IntervalInfo {
  /** Where the second note sits on the staff. */
  staff: string
  /** A well-known song that starts with this interval (upwards unless noted). */
  song: string
}

export const INTERVAL_INFO: Record<IntervalName, IntervalInfo> = {
  m2: { staff: 'Nachbarton: Linie → Zwischenraum', song: 'Der weiße Hai (Filmmusik)' },
  M2: { staff: 'Nachbarton: Linie → Zwischenraum', song: 'Alle meine Entchen' },
  m3: { staff: 'nächste Linie bzw. nächster Zwischenraum', song: 'Kuckuck, Kuckuck (abwärts)' },
  M3: { staff: 'nächste Linie bzw. nächster Zwischenraum', song: 'Oh When the Saints' },
  P4: { staff: 'Linie → Zwischenraum über der nächsten Linie', song: 'O Tannenbaum' },
  TT: { staff: 'wie die Quarte, aber übermäßig (F–H)', song: 'Maria (West Side Story)' },
  P5: { staff: 'übernächste Linie bzw. übernächster Zwischenraum', song: 'Morgen kommt der Weihnachtsmann' },
  m6: { staff: 'Linie → Zwischenraum, zwei Linien dazwischen', song: 'Bei mir bist du schön' },
  M6: { staff: 'Linie → Zwischenraum, zwei Linien dazwischen', song: 'Ein Prosit der Gemütlichkeit' },
  m7: { staff: 'drei Linien weiter bzw. drei Zwischenräume weiter', song: 'Somewhere (West Side Story)' },
  M7: { staff: 'drei Linien weiter bzw. drei Zwischenräume weiter', song: 'Take On Me (Refrain)' },
  P8: { staff: 'gleicher Notenname, Linie ↔ Zwischenraum', song: 'Somewhere Over the Rainbow' },
}

export const INTERVAL_TIPS = [
  'Prime, Quarte, Quinte und Oktave sind rein – alle anderen sind groß oder klein.',
  'Zählen: Notennamen inklusive Start- und Zielton. C → E = C, D, E = 3 Namen = Terz.',
  'Notenzeile: Terz, Quinte, Septime bleiben auf dem gleichen Typ (Linie → Linie); Sekunde, Quarte, Sexte, Oktave wechseln (Linie → Zwischenraum).',
  'Umkehren ergibt zusammen immer 9: Terz ↔ Sexte, Sekunde ↔ Septime, Quarte ↔ Quinte. Dabei wird groß zu klein, rein bleibt rein.',
  'Dur-Tonleiter als Maßstab: vom Grundton aus sind alle Töne groß oder rein. Ist der Zielton einen Halbton tiefer, ist das Intervall klein.',
  'Weiße Tasten: Quinten sind rein, außer H–F (vermindert). Quarten sind rein, außer F–H (Tritonus).',
  'Tritonus = 6 Halbtöne = genau die halbe Oktave.',
]
