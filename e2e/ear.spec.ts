import { type Page, expect, test } from '@playwright/test'
import { installFakePiano, pianoReceived, playNote } from './fakeMidi'
import { openRow } from './helpers'

const NOTE_ON = 0x90
const heardKeys = async (page: Page) =>
  (await pianoReceived(page)).filter((m) => (m[0] & 0xf0) === NOTE_ON && m[2] > 0).map((m) => m[1])

/** "Tasten" by ear, exact key, only middle C – so the heard note is known. */
async function startEarMiddleC(page: Page) {
  await page.goto('/#/practice/notes')
  await openRow(page, 'Abfrageart')
  await page.getByRole('radio', { name: 'Hören' }).click()
  await openRow(page, 'Bezugston')
  await page.getByRole('radio', { name: 'Ohne (absolutes Hören)' }).click()
  await openRow(page, 'Oktave')
  await page.getByRole('radio', { name: 'Genau die gehörte Taste' }).click()
  await openRow(page, 'Schlüssel')
  await page.getByRole('radio', { name: 'Violinschlüssel' }).click()
  await openRow(page, 'Tonumfang')
  await page.getByRole('radio', { name: 'Tastenbereich' }).click()
  const [low, high] = await page.locator('.range select').all()
  await low.selectOption({ label: 'C4' })
  await high.selectOption({ label: 'C4' })
  await expect(page.getByText('1 Aufgabe', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.getByText('Welcher Ton?')).toBeVisible()
}

test.beforeEach(async ({ page }) => {
  await installFakePiano(page)
})

test('plays the note, replays it after a mistake and counts only right or wrong', async ({ page }) => {
  await startEarMiddleC(page)
  await expect.poll(() => heardKeys(page)).toEqual([60])
  await expect(page.locator('.stat', { hasText: 'Letzte Zeit' })).toHaveCount(0)

  await playNote(page, 62)
  await expect(page.locator('.prompt.error')).toBeVisible()
  await expect.poll(() => heardKeys(page)).toEqual([60, 60])

  await page.getByRole('button', { name: '▶ Nochmal anhören' }).click()
  await expect.poll(() => heardKeys(page)).toEqual([60, 60, 60])

  await playNote(page, 60)
  await expect(page.locator('.result .heading')).toHaveText('Richtig – nach 1 Fehlversuch')
})

test('plays the tonic of the key as reference tone before the note', async ({ page }) => {
  await page.goto('/#/practice/notes')
  await openRow(page, 'Abfrageart')
  await page.getByRole('radio', { name: 'Hören' }).click()
  await openRow(page, 'Tonarten')
  await page.getByRole('radio', { name: 'Ausgewählte Tonarten' }).click()
  await page.getByRole('checkbox', { name: 'G-Dur' }).click()
  await page.getByRole('checkbox', { name: 'C-Dur' }).click()
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.getByText('Bezugston: G (zuerst gespielt)')).toBeVisible()
  await expect.poll(async () => (await heardKeys(page)).length, { timeout: 6000 }).toBe(2)
  expect((await heardKeys(page))[0] % 12).toBe(7)
})

test('heard tasks show up apart from the times in the statistics', async ({ page }) => {
  await startEarMiddleC(page)
  await playNote(page, 60)
  await expect(page.locator('.result .heading')).toHaveText('Richtig gehört!')
  await page.getByRole('button', { name: 'Beenden' }).click()
  await page.goto('/#/stats')
  await expect(page.getByText('Gehör: 100 % richtig')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Tasten nach Gehör' })).toBeVisible()
  await expect(page.locator('.data-table td', { hasText: /^C4$/ })).toBeVisible()
})

test('ear options appear only for "Hören"', async ({ page }) => {
  await page.goto('/#/practice/chords')
  await expect(page.locator('.filter-section .header', { hasText: 'Vorspielen' })).toHaveCount(0)
  await openRow(page, 'Abfrageart')
  await page.getByRole('radio', { name: 'Hören' }).click()
  for (const row of ['Vorspielen', 'Oktave', 'Hinweis']) {
    await expect(page.locator('.filter-section .header', { hasText: row })).toBeVisible()
  }
  await expect(page.locator('.filter-section .header', { hasText: 'Nach Stufe fragen' })).toHaveCount(0)
})
