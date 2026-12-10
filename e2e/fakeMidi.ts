import type { Page } from '@playwright/test'

type PianoWindow = { pianoSend: (bytes: number[]) => void; pianoReceived: () => number[][] }

export interface FakePianoOptions {
  /** Send notes received on MIDI-Out back as input, like a piano with MIDI thru. */
  echo?: boolean
}

/**
 * Replaces the Web MIDI API with a fake piano so the full input path
 * (MIDI message → hub → session) can be tested without hardware.
 * Its MIDI-Out port records what the app plays.
 */
export async function installFakePiano(page: Page, options: FakePianoOptions = {}) {
  await page.addInitScript((echo) => {
    const input = {
      id: 'fake-piano',
      name: 'Test-Piano',
      state: 'connected',
      onmidimessage: null as null | ((e: { data: Uint8Array; timeStamp: number }) => void),
    }
    const received: number[][] = []
    const output = {
      id: 'fake-piano-out',
      name: 'Test-Piano',
      state: 'connected',
      send(data: number[]) {
        received.push([...data])
        const command = data[0] & 0xf0
        if (echo && (command === 0x90 || command === 0x80)) {
          input.onmidimessage?.({ data: new Uint8Array(data), timeStamp: performance.now() })
        }
      },
    }
    const access = { inputs: new Map([[input.id, input]]), outputs: new Map([[output.id, output]]), onstatechange: null }
    Object.defineProperty(navigator, 'requestMIDIAccess', { value: async () => access })
    const w = window as unknown as PianoWindow
    w.pianoSend = (bytes) => input.onmidimessage?.({ data: new Uint8Array(bytes), timeStamp: performance.now() })
    w.pianoReceived = () => received
  }, options.echo ?? false)
}

/** Everything the app sent to the piano's MIDI-Out so far. */
export const pianoReceived = (page: Page) => page.evaluate(() => (window as unknown as PianoWindow).pianoReceived())

const send = (page: Page, bytes: number[]) =>
  page.evaluate((b) => (window as unknown as PianoWindow).pianoSend(b), bytes)

export const pressKey = (page: Page, midi: number, velocity = 64) => send(page, [0x90, midi, velocity])
export const releaseKey = (page: Page, midi: number) => send(page, [0x80, midi, 0])

/** Press and release – one note of a melody. */
export async function playNote(page: Page, midi: number) {
  await pressKey(page, midi)
  await releaseKey(page, midi)
}

/** Press all keys, keep them held, then release – a chord. */
export async function playChord(page: Page, keys: number[]) {
  for (const midi of keys) await pressKey(page, midi)
  for (const midi of keys) await releaseKey(page, midi)
}

/** A chord struck at once: all note-ons in one go, as timing between separate calls varies under load. */
export async function strikeChord(page: Page, keys: number[]) {
  await page.evaluate((list) => {
    const w = window as unknown as PianoWindow
    for (const midi of list) w.pianoSend([0x90, midi, 64])
  }, keys)
  for (const midi of keys) await releaseKey(page, midi)
}
