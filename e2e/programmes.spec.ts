import { expect, test } from '@playwright/test'
import { installFakePiano, playNote } from './fakeMidi'

test.beforeEach(async ({ page }) => {
  await installFakePiano(page)
})

test('learning path: choose a key, open a step and play it', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('checkbox', { name: 'G-Dur' }).click()
  await page.getByRole('checkbox', { name: 'C-Dur' }).click()
  await page.getByRole('link', { name: /Tonleiter/ }).first().click()
  await expect(page.getByRole('heading', { name: 'G-Dur: Tonleiter' })).toBeVisible()
  await expect(page.locator('.parts li')).toHaveCount(1)
  await expect(page.getByText('1 Aufgabe', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.locator('.stage .prompt')).toBeVisible()
  for (const midi of [55, 57, 59, 60, 62, 64, 66, 67]) await playNote(page, midi)
  await expect(page.locator('.result .heading')).toContainText('Richtig!')
})

test('the chosen key is remembered on the start page', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('checkbox', { name: 'e-Moll' }).click()
  await page.reload()
  await expect(page.getByRole('checkbox', { name: 'e-Moll' })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByRole('checkbox', { name: 'C-Dur' })).toHaveAttribute('aria-checked', 'true')
})

test('all keys with one accidental can be practised together', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '1 Vorzeichen' }).click()
  await expect(page.getByRole('checkbox', { name: 'C-Dur' })).toHaveAttribute('aria-checked', 'false')
  await page.getByRole('link', { name: /Tonleiter/ }).first().click()
  await expect(page.getByRole('heading', { name: 'G-Dur, e-Moll, F-Dur, d-Moll: Tonleiter' })).toBeVisible()
  await expect(page.getByText('4 Aufgaben', { exact: true })).toBeVisible()
})

test('notes in both clefs are a step of the learning path', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: /Töne in beiden Schlüsseln/ }).click()
  await expect(page.getByRole('heading', { name: 'C-Dur: Töne in beiden Schlüsseln' })).toBeVisible()
})

test('on the tablet the continue button of a chord is centred and not covered by the keys', async ({ page }) => {
  // Galaxy Tab S7 in landscape.
  await page.setViewportSize({ width: 1138, height: 712 })
  await page.goto('/#/programme/path:D:major:inversions')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.getByRole('button', { name: 'Weiß ich nicht' }).click()
  const button = page.getByRole('button', { name: 'Weiter' })
  const box = (await button.boundingBox())!
  const keys = (await page.locator('.keys').boundingBox())!
  expect(box.y + box.height).toBeLessThanOrEqual(keys.y)
  expect(Math.abs(box.x + box.width / 2 - 1138 / 2)).toBeLessThan(40)
  await button.click()
  await expect(page.locator('.stage .prompt')).toBeVisible()
})

test('a mixed programme shows the category of each task', async ({ page }) => {
  await page.goto('/#/programme/path:C:major:all')
  await expect(page.locator('.parts li')).toHaveCount(4)
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.locator('.toolbar .stat').first()).toHaveText(/Tasten|Tonleitern|Akkorde|Intervalle/)
})

test('"Anpassen" takes the programme into my own filters', async ({ page }) => {
  await page.goto('/#/programme/path:D:major:primaryTriads')
  await page.getByRole('button', { name: 'Anpassen' }).click()
  await expect(page).toHaveURL(/#\/practice\/chords$/)
  await expect(page.locator('.filter-section', { hasText: 'Tonarten' })).toContainText('D-Dur')
  await expect(page.locator('.filter-section', { hasText: 'Stufen' })).toContainText('I, IV, V')
})

test('ear-training levels start by ear', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: /Weite Intervalle/ }).click()
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.getByText('Welches Intervall?')).toBeVisible()
  await expect(page.getByText(/^Startton: /)).toBeVisible()
})
