import type { AttemptRecord, PresetRecord, Storage } from './types'
import { validateBackup } from './backup'

/** Non-persistent storage for tests and for running without IndexedDB. */
export function createMemoryStorage(): Storage {
  let attempts: AttemptRecord[] = []
  let presets: PresetRecord[] = []
  let settings = new Map<string, unknown>()
  let nextId = 1

  return {
    attempts: {
      add: async (attempt) => {
        const id = nextId++
        attempts.push({ ...attempt, id })
        return id
      },
      byCategory: async (category) => attempts.filter((a) => a.category === category).sort((a, b) => a.at - b.at),
      all: async () => [...attempts],
    },
    presets: {
      list: async (category) => presets.filter((p) => p.category === category),
      save: async (preset) => {
        const id = preset.id ?? nextId++
        presets = [...presets.filter((p) => p.id !== id), { ...preset, id }]
        return id
      },
      remove: async (id) => {
        presets = presets.filter((p) => p.id !== id)
      },
    },
    settings: {
      get: async <T>(key: string) => settings.get(key) as T | undefined,
      put: async (key, value) => {
        settings.set(key, value)
      },
    },
    exportAll: async () => ({
      format: 'klavier-trainer-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      attempts: [...attempts],
      presets: [...presets],
      settings: [...settings].map(([key, value]) => ({ key, value })),
    }),
    importAll: async (data) => {
      validateBackup(data)
      attempts = [...data.attempts]
      presets = [...data.presets]
      settings = new Map(data.settings.map((s) => [s.key, s.value]))
    },
  }
}
