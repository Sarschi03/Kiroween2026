import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

declare global {
  interface Window {
    echoMicrophoneRequests?: number
  }
}

async function startWithKeyboard(page: Page) {
  await page.goto('/')
  const enter = page.getByRole('button', { name: 'Enter the facility' })
  await enter.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status')).toHaveText('Send a pulse to find the corridor.')
}

async function scanColors(page: Page) {
  const screenshot = await page.screenshot({
    clip: { x: 170, y: 100, width: 620, height: 380 },
    style: '.reticle { visibility: hidden }',
  })
  return page.evaluate(async (png) => {
    const bytes = Uint8Array.from(atob(png), (character) => character.charCodeAt(0))
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')!
    context.drawImage(image, 0, 0)
    image.close()
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
    const colors = { total: 0, blue: 0, warm: 0, green: 0, cyan: 0, monster: 0 }
    for (let index = 0; index < pixels.length; index += 4) {
      const r = pixels[index]!
      const g = pixels[index + 1]!
      const b = pixels[index + 2]!
      if (r > 55 && g < 0.42 * r && b > 1.2 * g) {
        colors.monster++
        continue
      }
      if (Math.max(r, g, b) > 55) colors.total++
      if (b > 65 && b > 1.24 * g) colors.blue++
      if (r > 65 && r > 1.35 * b) colors.warm++
      if (g > 50 && b > 55 && g > 1.35 * r && b > 1.4 * r) colors.cyan++
      if (g > 65 && g > 1.18 * r && g > 1.13 * b) colors.green++
    }
    return colors
  }, screenshot.toString('base64'))
}

test.use({ viewport: { width: 960, height: 540 }, reducedMotion: 'reduce' })

test('renders the facility monster before a pulse and fades the environment back to dark', async ({ page }, testInfo) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await startWithKeyboard(page)
  const idle = await scanColors(page)
  expect(idle.monster).toBeGreaterThan(100)
  const darkReturns = idle.total
  await page.screenshot({ path: testInfo.outputPath('facility-monsters.png') })
  expect(darkReturns).toBeLessThan(20)
  const frameTimes = page.evaluate(() => new Promise<number[]>((resolve) => {
    const intervals: number[] = []
    let previous = 0
    function sample(now: number) {
      if (previous > 0) intervals.push(now - previous)
      previous = now
      if (intervals.length === 45) resolve(intervals)
      else requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  }))
  await page.keyboard.press('Space')
  await expect(page.getByRole('status')).toHaveText('Pulses sent · 1')
  await expect.poll(async () => (await scanColors(page)).total, { timeout: 2000, intervals: [80, 120, 150] }).toBeGreaterThan(100)
  await page.screenshot({ path: testInfo.outputPath('manual-wave.png') })
  const frames = (await frameTimes).sort((a, b) => a - b)
  console.log('Manual wave frame times (ms)', { median: frames[22], p95: frames[42] })
  await expect.poll(async () => (await scanColors(page)).total, { timeout: 6500 }).toBeLessThanOrEqual(darkReturns + 2)
  expect((await scanColors(page)).monster).toBeGreaterThan(idle.monster)
  expect(errors).toEqual([])
})

test('supports keyboard-only movement, looking, pause, resume and restart', async ({ page }) => {
  await startWithKeyboard(page)
  await page.keyboard.down('w')
  await page.keyboard.press('Space')
  await expect(page.getByRole('status')).toHaveText('Pulses sent · 1')
  await page.keyboard.up('w')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Escape')
  const pauseTitle = page.getByRole('heading', { name: 'Paused' })
  await expect(pauseTitle).toBeVisible()
  await expect(page.getByRole('slider', { name: 'Master volume' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Resume' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status')).toHaveText('Pulses sent · 1')
  await page.keyboard.press('p')
  await expect(pauseTitle).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Restart' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status')).toHaveText('Send a pulse to find the corridor.')
  await page.keyboard.press('Space')
  await expect(page.getByRole('status')).toHaveText('Pulses sent · 1')
})

test('can send keyboard pulses with microphone access denied', async ({ page }) => {
  await page.route('**/', async (route) => {
    const response = await route.fetch()
    await route.fulfill({
      response,
      headers: { ...response.headers(), 'permissions-policy': 'microphone=()' },
    })
  })
  await page.addInitScript(() => {
    window.echoMicrophoneRequests = 0
    const request = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia = (constraints) => {
      window.echoMicrophoneRequests = (window.echoMicrophoneRequests ?? 0) + 1
      return request(constraints)
    }
  })
  await startWithKeyboard(page)
  expect(await page.evaluate(async () => (await navigator.permissions.query({ name: 'microphone' as PermissionName })).state)).toBe('denied')
  await page.keyboard.press('Space')
  await expect(page.getByRole('status')).toHaveText('Pulses sent · 1')
  expect(await page.evaluate(() => window.echoMicrophoneRequests)).toBe(0)
})

test('walks out to the forest and sees cyan returns', async ({ page }, testInfo) => {
  await startWithKeyboard(page)
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  await page.waitForTimeout(5600)
  await page.keyboard.up('w')
  await page.keyboard.up('Shift')
  await page.keyboard.down('s')
  await page.waitForTimeout(260)
  await page.keyboard.up('s')
  await page.keyboard.down('Shift')
  await page.keyboard.down('d')
  await expect(page.getByText('Forest trail', { exact: true })).toBeVisible({ timeout: 6500 })
  await page.waitForTimeout(620)
  await page.keyboard.up('d')
  await page.keyboard.up('Shift')
  await page.keyboard.down('ArrowRight')
  await page.waitForTimeout(900)
  await page.keyboard.up('ArrowRight')
  expect((await scanColors(page)).monster).toBeGreaterThan(80)
  await page.screenshot({ path: testInfo.outputPath('crawler.png') })
  await page.keyboard.press('Space')

  await expect.poll(async () => (await scanColors(page)).cyan,
    { timeout: 1900, intervals: [80, 120, 160] }).toBeGreaterThan(100)
  const screenshot = testInfo.outputPath('forest-scan.png')
  await page.screenshot({ path: screenshot })
  await testInfo.attach('forest scan', { path: screenshot, contentType: 'image/png' })

  // With the camera facing east, S takes the player back through the same doorway.
  await page.keyboard.down('s')
  await expect(page.getByText('Facility', { exact: true })).toBeVisible({ timeout: 4500 })
  await page.keyboard.up('s')
})

test('walking sends cyan pulses and a nearby panel returns amber', async ({ page }, testInfo) => {
  await startWithKeyboard(page)
  await page.keyboard.down('ArrowDown')
  await page.waitForTimeout(310)
  await page.keyboard.up('ArrowDown')
  await page.keyboard.down('d')
  try {
    await expect.poll(async () => (await scanColors(page)).cyan, { timeout: 3600, intervals: [80, 80, 100] }).toBeGreaterThan(20)
  } finally {
    await page.keyboard.up('d')
  }
  await expect(page.getByRole('status')).toHaveText('Send a pulse to find the corridor.')

  // Start the panel check from a known pose, independent of footstep screenshot timing.
  await startWithKeyboard(page)
  await page.keyboard.down('d')
  await page.waitForTimeout(410)
  await page.keyboard.up('d')
  await page.keyboard.down('ArrowRight')
  await page.waitForTimeout(240)
  await page.keyboard.up('ArrowRight')
  await expect.poll(async () => (await scanColors(page)).warm, { timeout: 1600 }).toBeLessThan(5)
  await page.keyboard.press('e')
  await expect.poll(async () => (await scanColors(page)).warm, { timeout: 1900, intervals: [40, 60] }).toBeGreaterThan(30)
  await page.screenshot({ path: testInfo.outputPath('control-panel-wave.png') })
})
