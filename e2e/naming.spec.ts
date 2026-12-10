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
  // Only named so far: no switch, the named tasks are shown.
  await expect(page.getByRole('radio', { name: 'Am Klavier' })).toHaveCount(0)
  await expect(page.locator('.tile', { hasText: 'Tasten' })).toContainText('heute')

  // The answer is stored per category: back to the piano, with the same single task.
  await page.goto('/#/practice/notes')
  await choose(page, 'Antwort', 'Am Klavier spielen')
  await choose(page, 'Abfrageart', 'Als Note')
  await expectTaskCount(page, 1)
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.locator('.staff svg')).toBeVisible()
  await playNote(page, 60)
  await expect(page.locator('.result')).toBeVisible()
  await page.getByRole('button', { name: 'Beenden' }).click()
  await page.getByRole('link', { name: 'Auswertung' }).click()
  await expect(page.getByRole('radio', { name: 'Am Klavier' })).toHaveAttribute('aria-checked', 'true')
  await expect(page.locator('.card', { hasText: 'Alle Aufgaben' })).toContainText('1 Aufgaben')
  await page.getByRole('radio', { name: 'Benannt' }).click()
  await expect(page.locator('.card', { hasText: 'Alle Aufgaben' }).locator('tbody tr').first().locator('td').nth(6)).toHaveText('3')
})

test('spells a chord by tapping its notes from the lowest up', async ({ page }) => {
  await page.goto('/#/practice/chords')
  await choose(page, 'Antwort', 'Töne antippen (ohne Klavier)')
  await choose(page, 'Tonarten', 'Ausgewählte Tonarten')
  await toggleChip(page, 'Umkehrungen', 'Grundstellung')
  await page.getByRole('checkbox', { name: '1. Umkehrung', exact: true }).click()
  await expectTaskCount(page, 1)
  await page.getByRole('button', { name: 'Start', exact: true }).click()

  // C major, 2nd inversion: G – C – E.
  await expect(page.locator('.prompt')).toContainText('2. Umkehrung')
  const pad = page.locator('.answer-pad')
  await pad.getByRole('button', { name: 'C', exact: true }).click()
  await expect(pad.locator('.notes')).toHaveText('C')
  await pad.getByRole('button', { name: 'Letzten Ton löschen' }).click()
  await pad.getByRole('button', { name: 'C', exact: true }).click()
  await pad.getByRole('button', { name: 'E', exact: true }).click()
  await pad.getByRole('button', { name: 'G', exact: true }).click()
  await expect(pad.locator('.wrong')).toBeVisible()
  await expect(pad.locator('.notes')).toHaveText('…')
  for (const name of ['G', 'C', 'E']) await pad.getByRole('button', { name, exact: true }).click()
  await expect(page.locator('.result .heading')).toContainText('Richtig')
})

test('spells the accidentals of a key, also none', async ({ page }) => {
  await page.goto('/#/practice/scales')
  await choose(page, 'Antwort', 'Töne antippen (ohne Klavier)')
  await choose(page, 'Tonarten', 'Ausgewählte Tonarten')
  await choose(page, 'Abfrageart', 'Vorzeichen')
  await expectTaskCount(page, 1)
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.locator('.answer-pad')).toContainText('Welche Vorzeichen?')
  await page.getByRole('button', { name: 'Keine Vorzeichen' }).click()
  await expect(page.locator('.result .heading')).toContainText('Richtig')
})

test('single notes cannot be spelled', async ({ page }) => {
  await page.goto('/#/practice/notes')
  await openRow(page, 'Antwort')
  await expect(page.getByRole('radio', { name: 'Töne antippen (ohne Klavier)' })).toHaveCount(0)
})

test('writes down a heard chord as a dictation', async ({ page }) => {
  await page.goto('/#/practice/chords')
  await choose(page, 'Antwort', 'Töne antippen (ohne Klavier)')
  await choose(page, 'Abfrageart', 'Hören (Diktat)')
  await choose(page, 'Tonarten', 'Ausgewählte Tonarten')
  await toggleChip(page, 'Umkehrungen', 'Grundstellung')
  await page.getByRole('checkbox', { name: '1. Umkehrung', exact: true }).click()
  await expectTaskCount(page, 1)
  await page.getByRole('button', { name: 'Start', exact: true }).click()

  // C major, 2nd inversion, heard: G – C – E. A wrong answer counts and the chord is played again.
  const pad = page.locator('.answer-pad')
  await expect(pad).toContainText('Welche Töne hörst du?')
  for (const name of ['C', 'E', 'G']) await pad.getByRole('button', { name, exact: true }).click()
  await expect(pad.locator('.wrong')).toBeVisible()
  for (const name of ['G', 'C', 'E']) await pad.getByRole('button', { name, exact: true }).click()
  await expect(page.locator('.result')).toBeVisible()
})
