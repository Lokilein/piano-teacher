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

export interface BackupData {
  format: 'klavier-trainer-backup'
  version: 1
  exportedAt: string
  attempts: AttemptRecord[]
  presets: PresetRecord[]
  settings: { key: string; value: unknown }[]
}

export interface Storage {
  attempts: AttemptRepository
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
