import { expect, test } from '@playwright/test'
import { installFakePiano, playNote } from './fakeMidi'

test.beforeEach(async ({ page }) => {
  await installFakePiano(page)
})

/** Restricts the "Tasten" exercise to the single task middle C. */
async function startMiddleCOnly(page: import('@playwright/test').Page) {
  await page.goto('/#/practice/notes')
  await page.getByRole('radio', { name: 'Tastenbereich' }).click()
  const [low, high] = await page.locator('.range select').all()
  await low.selectOption({ label: 'C4' })
  await high.selectOption({ label: 'C4' })
  await expect(page.getByText('1 Aufgabe', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.locator('.staff svg')).toBeVisible()
}

test('shows the connected piano', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('link', { name: /Test-Piano/ })).toBeVisible()
})

test('counts a wrong key and accepts the right one from the piano', async ({ page }) => {
  await startMiddleCOnly(page)
  await playNote(page, 62)
  await expect(page.locator('.prompt.error')).toBeVisible()
  await expect(page.locator('.stat', { hasText: 'Fehler' })).toContainText('1')
  await playNote(page, 60)
  await expect(page.locator('.stat', { hasText: 'Erledigt' })).toContainText('1')
})

test('accepts input from the on-screen keyboard', async ({ page }) => {
  await startMiddleCOnly(page)
  const middleC = page.locator('.keyboard rect.white').nth(23) // A0 is white key 0, C4 is 23
  await middleC.dispatchEvent('pointerdown', { pointerId: 1 })
  await page.locator('.keyboard').dispatchEvent('pointerup', { pointerId: 1 })
  await expect(page.locator('.stat', { hasText: 'Erledigt' })).toContainText('1')
})

test('"Weiß ich nicht" shows the solution until "Weiter"', async ({ page }) => {
  await startMiddleCOnly(page)
  await page.getByRole('button', { name: 'Weiß ich nicht' }).click()
  await expect(page.getByText('Lösung: C')).toBeVisible()
  await expect(page.locator('.keyboard rect.solution')).toHaveCount(1)
  await page.getByRole('button', { name: 'Weiter' }).click()
  await expect(page.getByText('Lösung')).toBeHidden()
})

test('pause stops input until resumed', async ({ page }) => {
  await startMiddleCOnly(page)
  await page.getByRole('button', { name: 'Pause' }).click()
  await playNote(page, 60)
  await expect(page.locator('.stat', { hasText: 'Erledigt' })).toContainText('0')
  await page.getByRole('button', { name: 'Fortsetzen' }).click()
  await playNote(page, 60)
  await expect(page.locator('.stat', { hasText: 'Erledigt' })).toContainText('1')
})

test('reference view renders the scale', async ({ page }) => {
  await page.goto('/#/reference')
  await expect(page.locator('.staff svg')).toBeVisible()
  await expect(page.locator('.keyboard rect.solution')).toHaveCount(8)
})
