import { type Page, expect, test } from '@playwright/test'
import { installFakePiano, playNote } from './fakeMidi'

test.beforeEach(async ({ page }) => {
  await installFakePiano(page)
})

/** Level 1 with the right hand: every note is middle C, only the rhythm changes. */
async function startLevelOne(page: Page) {
  await page.goto('/#/sight-reading')
  await page.getByRole('button', { name: /Ein Ton: Viertel und Pausen/ }).click()
  await page.getByRole('radio', { name: 'Rechte Hand' }).click()
  await page.getByRole('radio', { name: '1', exact: true }).click()
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.locator('.piece svg')).toBeVisible()
}

/** Plays middle C until the piece is done; a level-1 measure has at most four notes. */
async function playUntilDone(page: Page) {
  for (let i = 0; i < 6 && !(await page.locator('.result').isVisible()); i++) await playNote(page, 60)
  await expect(page.locator('.result')).toBeVisible()
}

test('is reachable from the start page', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: /Vom Blatt spielen/ }).first().click()
  await expect(page).toHaveURL(/#\/sight-reading/)
  await expect(page.getByRole('heading', { name: 'Stufe' })).toBeVisible()
})

test('plays a piece in wait mode and rates it', async ({ page }) => {
  await startLevelOne(page)
  await playUntilDone(page)
  await expect(page.locator('.score', { hasText: 'Töne getroffen' })).toContainText('100 %')
  await expect(page.getByRole('button', { name: '▶ Meine Aufnahme' })).toBeVisible()
})

test('waits on a wrong key and counts it', async ({ page }) => {
  await startLevelOne(page)
  await playNote(page, 62)
  await expect(page.locator('.stat', { hasText: 'Fehler' })).toContainText('1')
  await playUntilDone(page)
  await expect(page.locator('.score', { hasText: 'falsche Tasten' })).toContainText('1')
})

test('"Weiter" brings a new piece', async ({ page }) => {
  await startLevelOne(page)
  await playUntilDone(page)
  await page.getByRole('button', { name: 'Weiter' }).click()
  await expect(page.locator('.result')).toBeHidden()
  await expect(page.locator('.stat', { hasText: 'Stück' })).toContainText('2')
})

test('draws both hands on a grand staff', async ({ page }) => {
  await page.goto('/#/sight-reading')
  await page.getByRole('button', { name: /Akkorde/ }).click()
  await page.getByRole('radio', { name: 'Beide Hände' }).click()
  await page.getByRole('radio', { name: '4', exact: true }).click()
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.locator('.piece svg')).toBeVisible()
  // Two staves of five lines per measure, four measures.
  await expect(page.locator('.piece svg .vf-stave')).toHaveCount(8)
})

/** Level 1, one measure, fastest tempo: count-in and piece take about three seconds. */
async function startPlayThrough(page: Page) {
  await page.goto('/#/sight-reading')
  await page.getByRole('button', { name: /Ein Ton: Viertel und Pausen/ }).click()
  await page.getByRole('radio', { name: 'Rechte Hand' }).click()
  await page.getByRole('radio', { name: '1', exact: true }).click()
  await page.getByRole('radiogroup', { name: 'Modus', exact: true }).getByRole('radio', { name: 'Durchspielen' }).click()
  await page.locator('#bpm').fill('160')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.locator('.piece svg')).toBeVisible()
}

test('play-through: a key starts the count-in, the result compares with the piece', async ({ page }) => {
  await startPlayThrough(page)
  await playNote(page, 60)
  await expect(page.locator('.count')).toContainText(/Vorzähler|Gleich/)
  await expect(page.locator('.beat.on')).toHaveCount(1)
  await expect(page.locator('.result')).toBeVisible({ timeout: 8000 })
  await expect(page.locator('.score', { hasText: 'Töne getroffen' })).toContainText('0 %')
  await expect(page.locator('.score', { hasText: 'nicht gespielt' })).not.toContainText(/^0/)
  await expect(page.locator('.roll svg')).toBeVisible()
})

test('play-through: the same piece can be repeated as often as wanted', async ({ page }) => {
  await startPlayThrough(page)
  // VexFlow numbers its elements anew on every drawing.
  const drawing = async () => (await page.locator('.piece svg').innerHTML()).replace(/ id="[^"]*"/g, '')
  const firstPiece = await drawing()
  for (let round = 0; round < 2; round++) {
    await page.getByRole('button', { name: '▶ Vorzählen' }).click()
    await expect(page.locator('.result')).toBeVisible({ timeout: 8000 })
    await page.locator('.result').getByRole('button', { name: 'Nochmal' }).click()
    await expect(page.locator('.result')).toBeHidden()
    await expect(page.getByRole('button', { name: '▶ Vorzählen' })).toBeVisible()
  }
  expect(await drawing()).toBe(firstPiece)
})

test('a finished piece shows its score and appears in the history', async ({ page }) => {
  await startLevelOne(page)
  await playUntilDone(page)
  await expect(page.locator('.score.total')).toContainText('100')
  await page.locator('.result').getByRole('button', { name: 'Nochmal' }).click()
  await playUntilDone(page)
  await expect(page.locator('.score.total')).toContainText('Wiederholung')
  await page.getByRole('button', { name: 'Beenden' }).click()
  const rows = page.locator('.history tbody tr')
  // Repeats are left out unless asked for.
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('Stufe 1')
  await page.getByLabel('Wiederholungen mitzählen').check()
  await expect(rows).toHaveCount(2)
})
