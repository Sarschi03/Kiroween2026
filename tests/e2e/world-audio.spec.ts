import { expect, test } from '@playwright/test'

test('loads the ambient recording after entry and renders a machinery cycle without errors', async ({ page }) => {
  const errors: string[] = []
  const musicWarnings: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
    if (message.text().includes('Ambient music unavailable')) musicWarnings.push(message.text())
  })
  await page.goto('/')
  const music = page.waitForResponse((response) => response.url().endsWith('/audio/horror-suspense.mp3'))
  const enter = page.getByRole('button', { name: /^Enter(?: the facility)?$/ })
  await enter.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Delivery objective')).toBeVisible()
  await expect(page.locator('.readout')).toBeEmpty()
  expect((await music).ok()).toBe(true)
  await page.keyboard.press('Space')
  await expect(page.getByRole('status')).toContainText('1')
  // The service slider starts its first autonomous cycle at simulation second 8.
  await page.waitForTimeout(10_500)
  expect(errors).toEqual([])
  expect(musicWarnings).toEqual([])
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible()
})
