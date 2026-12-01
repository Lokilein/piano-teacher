import { expect, test } from '@playwright/test'
import { installFakePiano, playNote } from './fakeMidi'

type PianoWindow = { pianoSend: (bytes: number[]) => void }

test('the MIDI monitor lists messages and measures the clock', async ({ page }) => {
  await installFakePiano(page)
  await page.goto('/#/settings')
  await page.getByText('MIDI-Monitor').click()
  await page.getByRole('button', { name: 'Monitor starten' }).click()
  await expect(page.locator('.ports')).toContainText('Test-Piano')

  await playNote(page, 60)
  await page.evaluate(() => (window as unknown as PianoWindow).pianoSend([0xb0, 64, 127]))
  await expect(page.locator('.log')).toContainText('Note an · Kanal 1 · Taste 60')
  await expect(page.locator('.log')).toContainText('Sustain-Pedal')

  // 120 BPM: 24 pulses per half second, sent in real time.
  await page.evaluate(async () => {
    const w = window as unknown as PianoWindow
    w.pianoSend([0xfa])
    for (let i = 0; i < 30; i++) {
      w.pianoSend([0xf8])
      await new Promise((r) => setTimeout(r, 500 / 24))
    }
  })
  await expect(page.locator('.summary')).toContainText('läuft')
  await expect(page.locator('.log')).toContainText('Start')
  // Clock pulses are counted, not listed.
  await expect(page.locator('.log')).not.toContainText('Clock (Taktgeber)')
})
