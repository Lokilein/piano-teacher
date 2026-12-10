import { type Page, expect, test } from '@playwright/test'
import { installFakePiano, playNote } from './fakeMidi'
import { startMiddleCOnly } from './helpers'

test.beforeEach(async ({ page }) => {
  await installFakePiano(page)
})

test('shows an empty state before the first practice', async ({ page }) => {
  await page.goto('/#/stats')
  await expect(page.getByText('Noch keine Daten. Übe eine Runde')).toBeVisible()
})

async function practiseMiddleC(page: Page, selection?: string) {
  await startMiddleCOnly(page, selection)
  for (let i = 0; i < 3; i++) {
    await playNote(page, 60)
    await expect(page.locator('.result')).toBeVisible()
    await page.keyboard.press('Enter')
  }
  await page.getByRole('button', { name: 'Beenden' }).click()
}

test('counts problem-case practice as practising today', async ({ page }) => {
  await practiseMiddleC(page, 'Nur Problemfälle')
  await page.getByRole('link', { name: 'Auswertung' }).click()
  const tile = page.locator('.tile', { hasText: 'Tasten' })
  await expect(tile).toContainText('heute wie üblich')
  await expect(tile).not.toContainText('noch nicht geübt')
})

test('shows tile, trend and task table after practising', async ({ page }) => {
  await practiseMiddleC(page)

  await page.getByRole('link', { name: 'Auswertung' }).click()
  await expect(page.locator('.tile', { hasText: 'Tasten' })).toContainText('heute')
  await expect(page.locator('.tile', { hasText: 'Intervalle' })).toContainText('Noch keine Daten')
  await expect(page.getByRole('heading', { name: 'Tasten: Tempo je Übungstag' })).toBeVisible()
  const row = page.locator('.card', { hasText: 'Alle Aufgaben' }).locator('tbody tr')
  await expect(row).toHaveCount(1)
  await expect(row.locator('td').first()).toHaveText('C4 · Violin')
  await expect(row.locator('td').nth(6)).toHaveText('3')
  await expect(page.locator('.keyboard rect[style]')).toHaveCount(1)

  await page.getByRole('button', { name: 'Tabelle' }).click()
  await expect(page.locator('.trend .data-table')).toContainText('Heute')
})
