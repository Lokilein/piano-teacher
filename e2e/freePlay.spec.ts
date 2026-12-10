import { expect, test } from '@playwright/test'
import { installFakePiano, pianoReceived, playNote, pressKey, strikeChord } from './fakeMidi'

const NOTE_ON = 0x90
const noteOns = async (page: Parameters<typeof pianoReceived>[0]) =>
  (await pianoReceived(page)).filter((m) => (m[0] & 0xf0) === NOTE_ON && m[2] > 0).map((m) => m[1])

test.beforeEach(async ({ page }) => {
  await installFakePiano(page)
  await page.goto('/')
  await page.getByRole('link', { name: 'Freies Spiel' }).click()
})

test('shows every key played, without an end', async ({ page }) => {
  await expect(page.getByText('Spiel einen Ton')).toBeVisible()
  await pressKey(page, 66)
  // F sharp while held, spelled in C major with a sharp.
  await expect(page.locator('.current')).toHaveText('Fis4')
  await playNote(page, 66)
  await strikeChord(page, [48, 52, 55])
  await expect(page.locator('.current')).toHaveText('C3 · E3 · G3')
  // The names stand below the staff: Fis4, Fis4 and the chord, highest note first.
  await expect(page.locator('.grand-staff svg')).toContainText('G3E3C3')

  for (let i = 0; i < 20; i++) await playNote(page, 60 + (i % 5))
  await expect(page.locator('.current')).toHaveText('E4')

  // The piano sounds by itself: nothing is sent back to it.
  expect(await noteOns(page)).toEqual([])
})

test('spells the notes in the chosen key', async ({ page }) => {
  await page.getByLabel('Tonart').selectOption({ label: 'Des-Dur' })
  await playNote(page, 66)
  await expect(page.locator('.current')).toHaveText('Ges4')
  await page.getByLabel('Tonart').selectOption({ label: 'C-Dur' })
})

test('the screen keyboard sounds, and the melody can be heard again', async ({ page }) => {
  await page.locator('.keyboard rect.white').nth(23).dispatchEvent('pointerdown', { pointerId: 1 })
  await page.locator('.keyboard').dispatchEvent('pointerup', { pointerId: 1 })
  await expect(page.locator('.current')).toHaveText('C4')
  expect(await noteOns(page)).toEqual([60])

  await playNote(page, 64)
  await page.getByRole('button', { name: 'Anhören' }).click()
  await expect.poll(() => noteOns(page)).toEqual([60, 60, 64])

  await page.getByRole('button', { name: 'Neu beginnen' }).click()
  await expect(page.getByText('Spiel einen Ton')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Anhören' })).toBeDisabled()
})
