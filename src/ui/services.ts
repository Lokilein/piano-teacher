import { NoteInputHub } from '@/midi'
import { type Storage, createDexieStorage, createMemoryStorage } from '@/storage'

/**
 * App-wide adapter instances. Created once and shared by the stores, so that the
 * piano and the on-screen keyboard feed the very same input hub.
 */
export const inputHub = new NoteInputHub()

export const storage: Storage = typeof indexedDB !== 'undefined' ? createDexieStorage() : createMemoryStorage()
