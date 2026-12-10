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
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.locator('.stage .prompt')).toBeVisible()
}

export const completed = (page: Page) => page.locator('.stat', { hasText: 'Erledigt' })

/** Restricts the "Tasten" exercise to the single task middle C; optionally with another selection mode. */
export async function startMiddleCOnly(page: Page, selection?: string) {
  await page.goto('/#/practice/notes')
  await openRow(page, 'Abfrageart')
  await page.getByRole('radio', { name: 'Als Note' }).click()
  await openRow(page, 'Schlüssel')
  await page.getByRole('radio', { name: 'Violinschlüssel' }).click()
  await openRow(page, 'Tonumfang')
  await page.getByRole('radio', { name: 'Tastenbereich' }).click()
  const [low, high] = await page.locator('.range select').all()
  await low.selectOption({ label: 'C4' })
  await high.selectOption({ label: 'C4' })
  await expect(page.getByText('1 Aufgabe', { exact: true })).toBeVisible()
  if (selection) await choose(page, 'Auswahl', selection)
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.locator('.staff svg')).toBeVisible()
}
