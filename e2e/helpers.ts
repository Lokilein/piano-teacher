import { type Page, expect } from '@playwright/test'

export async function openRow(page: Page, title: string) {
  await page.locator('.filter-section .header', { hasText: title }).click()
}

export async function choose(page: Page, row: string, option: string) {
  await openRow(page, row)
  await page.getByRole('radio', { name: option, exact: true }).click()
}

/** Toggles a chip in a multi-select row (e.g. deselect "Moll"). */
export async function toggleChip(page: Page, row: string, option: string) {
  await openRow(page, row)
  await page.getByRole('checkbox', { name: option, exact: true }).click()
}

export async function expectTaskCount(page: Page, count: number) {
  await expect(page.locator('.count')).toHaveText(`${count} ${count === 1 ? 'Aufgabe' : 'Aufgaben'}`)
}

export async function start(page: Page) {
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.locator('.stage .prompt')).toBeVisible()
}

export const completed = (page: Page) => page.locator('.stat', { hasText: 'Erledigt' })
