import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { type AttemptRecord, type PieceRecord, type Storage, createDexieStorage, createMemoryStorage, localDay } from './index'

const attempt = (taskId: string, at: number): AttemptRecord => ({
  taskId,
  category: 'notes',
  timeMs: 1200,
  errors: 0,
  gaveUp: false,
  selection: 'random',
  at,
  day: '2026-11-30',
})

const piece = (score: number): PieceRecord => ({
  mode: 'wait',
  level: 1,
  hands: 'right',
  measures: 2,
  keyId: 'C:major',
  timeSignature: '4/4',
  bpm: 80,
  score,
  noteAccuracy: score,
  rhythmAccuracy: null,
  errors: 0,
  missed: 0,
  repeat: false,
  at: 1,
  day: '2026-12-01',
})

let dbCounter = 0
const implementations: [string, () => Storage][] = [
  ['dexie', () => createDexieStorage(`test-${dbCounter++}`)],
  ['memory', createMemoryStorage],
]

describe.each(implementations)('%s storage', (_name, create) => {
  it('stores attempts and returns them by category in time order', async () => {
    const storage = create()
    await storage.attempts.add(attempt('note:C4:treble', 2))
    await storage.attempts.add(attempt('note:D4:treble', 1))
    await storage.attempts.add({ ...attempt('scale:A:major', 3), category: 'scales' })
    const notes = await storage.attempts.byCategory('notes')
    expect(notes.map((a) => a.taskId)).toEqual(['note:D4:treble', 'note:C4:treble'])
  })

  it('stores settings and presets', async () => {
    const storage = create()
    await storage.settings.put('app', { naming: 'german' })
    expect(await storage.settings.get('app')).toEqual({ naming: 'german' })
    const id = await storage.presets.save({ name: 'Bass', category: 'notes', filters: { clef: 'bass' } })
    expect(await storage.presets.list('notes')).toHaveLength(1)
    await storage.presets.remove(id)
    expect(await storage.presets.list('notes')).toHaveLength(0)
  })

  it('round-trips a backup and replaces existing data on import', async () => {
    const source = create()
    await source.attempts.add(attempt('note:C4:treble', 1))
    await source.settings.put('app', { naming: 'english' })
    const backup = JSON.parse(JSON.stringify(await source.exportAll()))

    const target = create()
    await target.attempts.add(attempt('note:E4:treble', 5))
    await target.importAll(backup)
    expect((await target.attempts.all()).map((a) => a.taskId)).toEqual(['note:C4:treble'])
    expect(await target.settings.get('app')).toEqual({ naming: 'english' })
  })

  it('keeps sight-reading pieces apart and includes them in the backup', async () => {
    const source = create()
    await source.pieces.add(piece(90))
    await source.attempts.add(attempt('note:C4:treble', 1))
    expect((await source.pieces.all()).map((p) => p.score)).toEqual([90])
    const backup = JSON.parse(JSON.stringify(await source.exportAll()))
    expect(backup.version).toBe(2)
    const target = create()
    await target.pieces.add(piece(10))
    await target.importAll(backup)
    expect((await target.pieces.all()).map((p) => p.score)).toEqual([90])
  })

  it('still imports backups from before the sight-reading pieces', async () => {
    const target = create()
    await target.pieces.add(piece(10))
    await target.importAll({ format: 'klavier-trainer-backup', version: 1, exportedAt: '', attempts: [], presets: [], settings: [] })
    expect(await target.pieces.all()).toEqual([])
  })

  it('rejects files that are not a backup', async () => {
    await expect(create().importAll({ foo: 1 } as never)).rejects.toThrow()
  })
})

describe('localDay', () => {
  it('uses the local calendar day', () => {
    expect(localDay(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })
})
