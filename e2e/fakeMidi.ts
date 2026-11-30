import type { Page } from '@playwright/test'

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
    const send = (bytes: number[]) => input.onmidimessage?.({ data: new Uint8Array(bytes), timeStamp: performance.now() })
    ;(window as unknown as { playNote: (midi: number) => void }).playNote = (midi) => {
      send([0x90, midi, 80])
      send([0x80, midi, 0])
    }
  })
}

export async function playNote(page: Page, midi: number) {
  await page.evaluate((m) => (window as unknown as { playNote: (midi: number) => void }).playNote(m), midi)
}
