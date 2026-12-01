import { expect, test } from '@playwright/test'
import { installFakePiano, pianoReceived, playNote, pressKey, releaseKey } from './fakeMidi'
import { startMiddleCOnly } from './helpers'

const NOTE_ON = 0x90

const noteOns = async (page: Parameters<typeof pianoReceived>[0]) =>
  (await pianoReceived(page)).filter((m) => (m[0] & 0xf0) === NOTE_ON && m[2] > 0)

test.describe('with the piano connected', () => {
  test.beforeEach(async ({ page }) => {
    await installFakePiano(page)
  })

  test('the on-screen keyboard sounds on the piano', async ({ page }) => {
    await startMiddleCOnly(page)
    await page.locator('.keyboard rect.white').nth(23).dispatchEvent('pointerdown', { pointerId: 1 })
    await page.locator('.keyboard').dispatchEvent('pointerup', { pointerId: 1 })
    expect((await noteOns(page))[0]).toEqual([NOTE_ON, 60, 80])
  })

  test('keys played on the piano are not echoed back to it', async ({ page }) => {
    await page.goto('/#/settings')
    await page.getByRole('checkbox', { name: /automatisch vorspielen/ }).uncheck()
    await startMiddleCOnly(page)
    await playNote(page, 62)
    await playNote(page, 60)
    await expect(page.locator('.result')).toBeVisible()
    expect(await noteOns(page)).toEqual([])
  })

  test('the result page plays my own answer first, then the solution', async ({ page }) => {
    await startMiddleCOnly(page)
    await pressKey(page, 60, 33)
    // Solved, but the page only changes once the key is let go.
    await expect(page.locator('.prompt.success')).toBeVisible()
    await expect(page.locator('.result')).toHaveCount(0)
    await releaseKey(page, 60)
    await expect(page.locator('.result .heading')).toContainText('Richtig!')
    // Automatic: first my soft answer lifted to full loudness, then the solution (default velocity).
    await expect.poll(async () => (await noteOns(page)).map((m) => m[2])).toEqual([127, 80])
    await page.getByRole('button', { name: '▶ Meine Antwort' }).click()
    await expect.poll(async () => (await noteOns(page)).length).toBe(3)
    expect((await noteOns(page))[2]).toEqual([NOTE_ON, 60, 127])
  })

  test('"Weiß ich nicht" plays the solution but offers no own answer', async ({ page }) => {
    await startMiddleCOnly(page)
    await page.getByRole('button', { name: 'Weiß ich nicht' }).click()
    await expect.poll(async () => (await noteOns(page)).length).toBe(1)
    await expect(page.getByRole('button', { name: '▶ Musterlösung' })).toBeVisible()
    await expect(page.getByRole('button', { name: '▶ Meine Antwort' })).toHaveCount(0)
  })
})

test('an echo of the app\'s own notes does not count as a key press', async ({ page }) => {
  await installFakePiano(page, { echo: true })
  await startMiddleCOnly(page)
  await page.getByRole('button', { name: 'Weiß ich nicht' }).click()
  await page.waitForTimeout(800)
  await page.getByRole('button', { name: '▶ Musterlösung' }).click()
  await page.waitForTimeout(800)
  // An echoed key would have continued to the next task.
  await expect(page.locator('.result')).toBeVisible()
})

test('without a piano the samples for the tablet speaker are loaded', async ({ page }) => {
  const loaded: string[] = []
  page.on('response', (r) => {
    if (r.url().includes('/samples/') && r.ok()) loaded.push(r.url())
  })
  await page.goto('/')
  await expect.poll(() => loaded.length).toBe(30)
})
