import { expect, test } from '@playwright/test'
import { installFakePiano, playNote } from './fakeMidi'
import { choose, expectTaskCount, openRow, toggleChip } from './helpers'

test.beforeEach(async ({ page }) => {
  await installFakePiano(page)
})

/** Middle C in the treble clef, to be named. */
async function startNamingMiddleC(page: import('@playwright/test').Page) {
  await page.goto('/#/practice/notes')
  await choose(page, 'Antwort', 'Benennen (ohne Klavier)')
  await choose(page, 'Schlüssel', 'Violinschlüssel')
  await openRow(page, 'Tonumfang')
  await page.getByRole('radio', { name: 'Tastenbereich' }).click()
  const [low, high] = await page.locator('.range select').all()
  await low.selectOption({ label: 'C4' })
  await high.selectOption({ label: 'C4' })
  await expectTaskCount(page, 1)
  await page.getByRole('button', { name: 'Start', exact: true }).click()
}

test('names a note without the piano', async ({ page }) => {
  await startNamingMiddleC(page)
  await expect(page.locator('.answer-pad')).toContainText('Wie heißt der Ton?')
  // No keyboard while naming, and piano keys do not answer.
  await expect(page.locator('.keyboard')).toHaveCount(0)
  await playNote(page, 62)
  await expect(page.locator('.answer-pad .wrong')).toHaveCount(0)

  await page.getByRole('button', { name: 'D', exact: true }).click()
  await expect(page.locator('.answer-pad .wrong')).toBeVisible()
  await expect(page.getByText('Fehler: 1')).toBeVisible()
  await page.getByRole('button', { name: 'C', exact: true }).click()
  await expect(page.locator('.result .heading')).toContainText('Richtig')
  // The result page still shows the solution on the keyboard.
  await expect(page.locator('.keyboard')).toBeVisible()
})

test('names root, kind and inversion of a chord', async ({ page }) => {
  await page.goto('/#/practice/chords')
  await choose(page, 'Antwort', 'Benennen (ohne Klavier)')
  await choose(page, 'Tonarten', 'Ausgewählte Tonarten')
  await toggleChip(page, 'Umkehrungen', '2. Umkehrung')
  await page.getByRole('button', { name: 'Start', exact: true }).click()

  const pad = page.locator('.answer-pad')
  await expect(pad).toContainText('Welcher Akkord?')
  // Only C major is possible, so there is no choice of kind; root position or first inversion.
  await expect(pad.getByRole('button', { name: 'Dur', exact: true })).toHaveCount(0)
  await pad.getByRole('button', { name: 'C', exact: true }).click()
  await pad.getByRole('button', { name: 'Grundstellung' }).click()
  await pad.getByRole('button', { name: 'Prüfen' }).click()
  if (await pad.locator('.wrong').isVisible()) {
    await pad.getByRole('button', { name: 'C', exact: true }).click()
    await pad.getByRole('button', { name: '1. Umkehrung' }).click()
    await pad.getByRole('button', { name: 'Prüfen' }).click()
  }
  await expect(page.locator('.result .heading')).toContainText('Richtig')
})

test('named tasks are evaluated apart from played ones', async ({ page }) => {
  await startNamingMiddleC(page)
  for (let i = 0; i < 3; i++) {
    await page.getByRole('button', { name: 'C', exact: true }).click()
    await expect(page.locator('.result')).toBeVisible()
    await page.getByRole('button', { name: 'Weiter' }).click()
  }
  await page.getByRole('button', { name: 'Beenden' }).click()
  await page.getByRole('link', { name: 'Auswertung' }).click()
  // Only named so far: the statistics open on "Benannt".
  await expect(page.getByRole('radio', { name: 'Benannt' })).toHaveAttribute('aria-checked', 'true')
  await expect(page.locator('.tile', { hasText: 'Tasten' })).toContainText('heute')
  await page.getByRole('radio', { name: 'Am Klavier' }).click()
  await expect(page.locator('.tile', { hasText: 'Tasten' })).toContainText('Noch keine Daten')
})
