import { expect, test } from '@playwright/test'
import { installFakePiano, playNote } from './fakeMidi'

test.beforeEach(async ({ page }) => {
  await installFakePiano(page)
})

test('learning path: choose a key, open a step and play it', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('radio', { name: 'G-Dur' }).click()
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
  await page.getByRole('radio', { name: 'e-Moll' }).click()
  await page.reload()
  await expect(page.getByRole('radio', { name: 'e-Moll' })).toHaveAttribute('aria-checked', 'true')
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
