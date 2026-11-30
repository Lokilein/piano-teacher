import { expect, test } from '@playwright/test'

test('scale tab shows the whole/half-step schema', async ({ page }) => {
  await page.goto('/#/reference')
  await expect(page.locator('.step.half')).toHaveCount(2)
  await expect(page.getByText('Halbtöne liegen zwischen Ton 3–4 und 7–8')).toBeVisible()
})

test('degree tab lists the seven chords of the key', async ({ page }) => {
  await page.goto('/#/reference')
  await page.getByRole('radio', { name: 'Stufen' }).click()
  const rows = page.locator('.data-table tbody tr')
  await expect(rows).toHaveCount(7)
  await expect(rows.nth(6)).toContainText('h-vermindert')
  await page.getByRole('radio', { name: 'Septakkorde' }).click()
  await expect(rows.nth(4)).toContainText('G7')
})

test('chord tab explains how a seventh chord is built and where it belongs', async ({ page }) => {
  await page.goto('/#/reference?tab=chords')
  await page.getByLabel('Grundton').selectOption('G')
  await page.getByLabel('Akkordart').selectOption({ label: 'Dominantseptakkord' })
  await expect(page.getByText('Dur-Akkord + kleine Septime')).toBeVisible()
  await expect(page.getByText('Stufe V in C-Dur · VII in a-Moll')).toBeVisible()
  await page.getByLabel('Umkehrung').selectOption({ label: '3. Umkehrung' })
  await expect(page.locator('.notes')).toContainText('F')
})

test('interval tab shows example, memory aid and the chosen interval', async ({ page }) => {
  await page.goto('/#/reference?tab=intervals')
  await page.getByRole('row', { name: /Reine Quinte/ }).click()
  await expect(page.getByText('Reine Quinte aufwärts')).toBeVisible()
  await expect(page.getByRole('row', { name: /Reine Quinte/ })).toContainText('C → G')
  await expect(page.getByText('Prime, Quarte, Quinte und Oktave sind rein')).toBeVisible()
})
