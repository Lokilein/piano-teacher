import type { BackupData } from './types'

/** Guards the import against picking the wrong file – an import replaces everything. */
export function validateBackup(data: unknown): asserts data is BackupData {
  const candidate = data as Partial<BackupData> | null
  if (
    !candidate ||
    candidate.format !== 'klavier-trainer-backup' ||
    (candidate.version !== 1 && candidate.version !== 2) ||
    (candidate.pieces !== undefined && !Array.isArray(candidate.pieces)) ||
    !Array.isArray(candidate.attempts) ||
    !Array.isArray(candidate.presets) ||
    !Array.isArray(candidate.settings)
  ) {
    throw new Error('Die Datei ist kein gültiges Klavier-Trainer-Backup.')
  }
}

export function backupFileName(date = new Date()): string {
  return `klavier-trainer-backup-${date.toISOString().slice(0, 10)}.json`
}
