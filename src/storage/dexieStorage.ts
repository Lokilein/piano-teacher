import Dexie, { type EntityTable } from 'dexie'
import type { AttemptRecord, BackupData, PresetRecord, Storage } from './types'
import { validateBackup } from './backup'

interface SettingRow {
  key: string
  value: unknown
}

/**
 * Schema changes must be added as a new `db.version(n)` with an upgrade function,
 * never by editing an existing version – otherwise stored statistics are lost.
 */
class TrainerDatabase extends Dexie {
  attempts!: EntityTable<AttemptRecord, 'id'>
  presets!: EntityTable<PresetRecord, 'id'>
  settings!: EntityTable<SettingRow, 'key'>

  constructor(name: string) {
    super(name)
    this.version(1).stores({
      attempts: '++id, taskId, category, day, [category+day]',
      presets: '++id, category',
      settings: 'key',
    })
  }
}

export function createDexieStorage(name = 'klavier-trainer'): Storage {
  const db = new TrainerDatabase(name)
  return {
    attempts: {
      add: (attempt) => db.attempts.add(attempt) as Promise<number>,
      byCategory: (category) => db.attempts.where('category').equals(category).sortBy('at'),
      all: () => db.attempts.orderBy('id').toArray(),
    },
    presets: {
      list: (category) => db.presets.where('category').equals(category).sortBy('name'),
      save: (preset) => db.presets.put(preset) as Promise<number>,
      remove: (id) => db.presets.delete(id),
    },
    settings: {
      get: async <T>(key: string) => (await db.settings.get(key))?.value as T | undefined,
      put: async (key, value) => {
        await db.settings.put({ key, value })
      },
    },
    async exportAll(): Promise<BackupData> {
      return {
        format: 'klavier-trainer-backup',
        version: 1,
        exportedAt: new Date().toISOString(),
        attempts: await db.attempts.toArray(),
        presets: await db.presets.toArray(),
        settings: await db.settings.toArray(),
      }
    },
    async importAll(data) {
      validateBackup(data)
      await db.transaction('rw', db.attempts, db.presets, db.settings, async () => {
        await Promise.all([db.attempts.clear(), db.presets.clear(), db.settings.clear()])
        await db.attempts.bulkAdd(data.attempts)
        await db.presets.bulkAdd(data.presets)
        await db.settings.bulkAdd(data.settings)
      })
    },
  }
}

/** Asks the browser not to evict our data under storage pressure. */
export async function requestPersistentStorage(): Promise<boolean> {
  if (!navigator.storage?.persist) return false
  return (await navigator.storage.persisted()) || navigator.storage.persist()
}
