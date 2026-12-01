/**
 * Storage records and repository interfaces. Kept free of domain imports so that
 * storage stays a plain adapter at the bottom of the dependency chain.
 */

export interface AttemptRecord {
  id?: number
  /** Stable task ID, e.g. "note:C4:treble". */
  taskId: string
  category: string
  /** Null when the task was given up ("Weiß ich nicht"). */
  timeMs: number | null
  errors: number
  gaveUp: boolean
  /** Selection mode that produced the task; problem-case practice skews daily medians. */
  selection: string
  /** Epoch milliseconds. */
  at: number
  /** Local practice day, "YYYY-MM-DD". */
  day: string
}

export interface PresetRecord {
  id?: number
  name: string
  category: string
  filters: unknown
}

/** One piece played in "Vom Blatt spielen"; kept apart from the attempts of the categories. */
export interface PieceRecord {
  id?: number
  /** "wait" or "playThrough". */
  mode: string
  /** The level whose settings were used, null for my own combination. */
  level: number | null
  hands: string
  measures: number
  /** E.g. "D:minor". */
  keyId: string
  /** E.g. "3/4". */
  timeSignature: string
  bpm: number
  /** 0–100, what the history shows. */
  score: number
  noteAccuracy: number
  rhythmAccuracy: number | null
  errors: number
  missed: number
  /** Played again with "Nochmal": no longer read at sight. */
  repeat: boolean
  /** Epoch milliseconds. */
  at: number
  /** Local practice day, "YYYY-MM-DD". */
  day: string
}

export interface PieceRepository {
  add(piece: PieceRecord): Promise<number>
  /** In time order. */
  all(): Promise<PieceRecord[]>
}

export interface AttemptRepository {
  add(attempt: AttemptRecord): Promise<number>
  byCategory(category: string): Promise<AttemptRecord[]>
  all(): Promise<AttemptRecord[]>
}

export interface PresetRepository {
  list(category: string): Promise<PresetRecord[]>
  save(preset: PresetRecord): Promise<number>
  remove(id: number): Promise<void>
}

export interface SettingsRepository {
  get<T>(key: string): Promise<T | undefined>
  put<T>(key: string, value: T): Promise<void>
}

/** Version 2 added the sight-reading pieces; version 1 files can still be imported. */
export interface BackupData {
  format: 'klavier-trainer-backup'
  version: 1 | 2
  exportedAt: string
  attempts: AttemptRecord[]
  pieces?: PieceRecord[]
  presets: PresetRecord[]
  settings: { key: string; value: unknown }[]
}

export interface Storage {
  attempts: AttemptRepository
  pieces: PieceRepository
  presets: PresetRepository
  settings: SettingsRepository
  exportAll(): Promise<BackupData>
  /** Replaces all stored data. */
  importAll(data: BackupData): Promise<void>
}

export function localDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
