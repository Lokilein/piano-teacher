import { expect, test } from '@playwright/test'
import { installFakePiano, playChord, playNote } from './fakeMidi'
import { choose, completed, expectTaskCount, openRow, start, toggleChip } from './helpers'

test.beforeEach(async ({ page }) => {
  await installFakePiano(page)
})

/** Limits a category to C major only (the first key chosen). */
async function onlyCMajor(page: import('@playwright/test').Page) {
  await choose(page, 'Tonarten', 'Ausgewählte Tonarten')
  await expect(page.getByRole('checkbox', { name: 'C-Dur', exact: true })).toHaveAttribute('aria-checked', 'true')
}

test('scale: a wrong note restarts the run, the full scale succeeds', async ({ page }) => {
  await page.goto('/#/practice/scales')
  await onlyCMajor(page)
  await choose(page, 'Abfrageart', 'Über Namen')
  await expectTaskCount(page, 1)
  await start(page)
  await expect(page.getByText('C-Dur')).toBeVisible()

  await playNote(page, 60)
  await playNote(page, 62)
  await expect(page.locator('.progress .dot.done')).toHaveCount(2)
  await playNote(page, 63)
  await expect(page.locator('.prompt.error')).toBeVisible()
  await expect(page.locator('.progress .dot.done')).toHaveCount(0)

  for (const midi of [48, 50, 52, 53, 55, 57, 59, 60]) await playNote(page, midi)
  await expect(completed(page)).toContainText('1')
  await expect(page.locator('.result .title')).toHaveText(/^C.Dur.Tonleiter$/)
  await expect(page.locator('.keyboard rect.correct')).toHaveCount(8)
})

test('scale by key signature shows the signature and "Dur"', async ({ page }) => {
  await page.goto('/#/practice/scales')
  await onlyCMajor(page)
  await choose(page, 'Abfrageart', 'Über Vorzeichen')
  await start(page)
  await expect(page.locator('.signature .text-prompt')).toHaveText('Dur')
  await expect(page.locator('.signature svg')).toBeVisible()
})

test('chord by name: the right inversion in any octave', async ({ page }) => {
  await page.goto('/#/practice/chords')
  await onlyCMajor(page)
  await choose(page, 'Abfrageart', 'Als Akkordname')
  await toggleChip(page, 'Umkehrungen', 'Grundstellung')
  await page.getByRole('checkbox', { name: '2. Umkehrung' }).click()
  await expectTaskCount(page, 1)
  await start(page)
  await expect(page.getByText('1. Umkehrung')).toBeVisible()

  await playChord(page, [48, 52, 55]) // root position: wrong
  await expect(page.locator('.stat', { hasText: 'Fehler' })).toContainText('1')
  await playChord(page, [76, 79, 84]) // E G C, an octave up
  await expect(completed(page)).toContainText('1')
  await expect(page.locator('.result .title')).toHaveText(/^1\. Umkehrung C.Dur.Akkord$/)
  await expect(page.locator('.result .notes')).toHaveText('E–G–C')
})

test('chord on the staff renders a stacked chord', async ({ page }) => {
  await page.goto('/#/practice/chords')
  await onlyCMajor(page)
  await choose(page, 'Abfrageart', 'Als Noten')
  await start(page)
  await expect(page.locator('.staff svg .vf-stavenote')).toHaveCount(1)
})

test('interval by name: an octave up from the shown note', async ({ page }) => {
  const midiOf: Record<string, number> = { C: 60, D: 62, E: 64, F: 65, G: 67, A: 69, H: 71 }
  await page.goto('/#/practice/intervals')
  await onlyCMajor(page)
  await choose(page, 'Abfrageart', 'Als Name')
  await openRow(page, 'Intervalle')
  // Deselect everything except the octave.
  for (const name of ['kleine Sekunde', 'große Sekunde', 'kleine Terz', 'große Terz', 'reine Quarte', 'Tritonus',
    'reine Quinte', 'kleine Sexte', 'große Sexte', 'kleine Septime', 'große Septime']) {
    await page.getByRole('checkbox', { name, exact: true }).click()
  }
  await expectTaskCount(page, 7)
  await start(page)
  await expect(page.getByText('reine Oktave')).toBeVisible()
  const startName = (await page.locator('.sub').textContent())!.replace('aufwärts von ', '').trim()
  await playNote(page, midiOf[startName])
  await playNote(page, midiOf[startName] + 12)
  await expect(completed(page)).toContainText('1')
})

test('mix: shows the category of the current task', async ({ page }) => {
  await page.goto('/#/practice/mix')
  await toggleChip(page, 'Kategorien', 'Tasten')
  await page.getByRole('checkbox', { name: 'Akkorde und Umkehrungen' }).click()
  await page.getByRole('checkbox', { name: 'Intervalle' }).click()
  await expect(page.locator('.filter-section .header', { hasText: 'Kategorien' })).toContainText('Tonleitern')
  await start(page)
  await expect(page.locator('.toolbar')).toContainText('Tonleitern')
})

test('chord with mouse clicks on the on-screen keyboard: note by note, a wrong click resets', async ({ page }) => {
  await page.goto('/#/practice/chords')
  await onlyCMajor(page)
  await choose(page, 'Abfrageart', 'Als Akkordname')
  await toggleChip(page, 'Umkehrungen', '1. Umkehrung')
  await page.getByRole('checkbox', { name: '2. Umkehrung' }).click()
  await expectTaskCount(page, 1)
  await start(page)

  // White keys from A0: C4 = 23, D4 = 24, E4 = 25, G4 = 27.
  const click = async (whiteIndex: number) => {
    const key = page.locator('.keyboard rect.white').nth(whiteIndex)
    await key.dispatchEvent('pointerdown', { pointerId: 1 })
    await page.locator('.keyboard').dispatchEvent('pointerup', { pointerId: 1 })
  }
  await click(23)
  await click(25)
  await expect(page.locator('.keyboard rect.correct')).toHaveCount(2)
  await expect(page.locator('.progress .dot.done')).toHaveCount(2)

  await click(24) // D: wrong, back to zero
  await expect(page.locator('.stat', { hasText: 'Fehler' })).toContainText('1')
  await expect(page.locator('.keyboard rect.correct')).toHaveCount(0)

  await click(23)
  await click(25)
  await click(27)
  await expect(completed(page)).toContainText('1')
})

test('chord by scale degree: "Stufe II in C-Dur" is d minor, the result names the degree', async ({ page }) => {
  await page.goto('/#/practice/chords')
  await onlyCMajor(page)
  await toggleChip(page, 'Stufen', 'II')
  await page.getByRole('checkbox', { name: 'I', exact: true }).click()
  await toggleChip(page, 'Umkehrungen', '1. Umkehrung')
  await page.getByRole('checkbox', { name: '2. Umkehrung', exact: true }).click()
  await page.getByRole('checkbox', { name: '3. Umkehrung (nur Septakkorde)', exact: true }).click()
  await choose(page, 'Nach Stufe fragen', 'Nur nach Stufe')
  await expectTaskCount(page, 1)
  await start(page)

  await expect(page.getByText('Stufe II in C-Dur')).toBeVisible()
  await playChord(page, [50, 53, 57]) // D F A
  await expect(page.locator('.result .title')).toHaveText(/^Grundstellung d.Moll.Akkord$/)
  await expect(page.locator('.result .detail')).toHaveText('Stufe II in C-Dur')
  await expect(page.locator('.result .notes')).toHaveText('D–F–A')
})
