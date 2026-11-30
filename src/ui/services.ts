import { NoteInputHub } from '@/midi'
import { SamplePlayer, SoundOutput } from '@/audio'
import { type Storage, createDexieStorage, createMemoryStorage } from '@/storage'

/**
 * App-wide adapter instances. Created once and shared by the stores, so that the
 * piano and the on-screen keyboard feed the very same input hub.
 */
export const inputHub = new NoteInputHub()

/** Piano samples for the tablet's speaker; the piano itself is attached via MIDI-Out. */
export const speaker = new SamplePlayer()
export const sound = new SoundOutput(speaker)

export const storage: Storage = typeof indexedDB !== 'undefined' ? createDexieStorage() : createMemoryStorage()
