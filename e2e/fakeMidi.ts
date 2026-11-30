import type { Page } from '@playwright/test'

type PianoWindow = { pianoSend: (bytes: number[]) => void }

/**
 * Replaces the Web MIDI API with a fake piano so the full input path
 * (MIDI message → hub → session) can be tested without hardware.
 */
export async function installFakePiano(page: Page) {
  await page.addInitScript(() => {
    const input = {
      id: 'fake-piano',
      name: 'Test-Piano',
      state: 'connected',
      onmidimessage: null as null | ((e: { data: Uint8Array; timeStamp: number }) => void),
    }
    const access = { inputs: new Map([[input.id, input]]), onstatechange: null }
    Object.defineProperty(navigator, 'requestMIDIAccess', { value: async () => access })
    ;(window as unknown as PianoWindow).pianoSend = (bytes) =>
      input.onmidimessage?.({ data: new Uint8Array(bytes), timeStamp: performance.now() })
  })
}

const send = (page: Page, bytes: number[]) =>
  page.evaluate((b) => (window as unknown as PianoWindow).pianoSend(b), bytes)

export const pressKey = (page: Page, midi: number) => send(page, [0x90, midi, 80])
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
