import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

declare global {
  interface Window {
    echoMicrophoneRequests?: number
  }
}

async function startWithKeyboard(page: Page, useMicrophone = false) {
  await page.goto('/')
  const enter = page.getByRole('button', { name: 'Enter' })
  await enter.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Use your microphone?' })).toBeVisible()
  if (useMicrophone) await page.getByRole('button', { name: 'Use microphone', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Delivery objective')).toBeVisible()
  await expect(page.locator('.readout')).toBeEmpty()
}

async function scanColors(page: Page) {
  const screenshot = await page.screenshot({
    clip: { x: 170, y: 100, width: 620, height: 380 },
    style: '.reticle, .awareness, .minimap, .mission { visibility: hidden }',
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

test('a pulse reveals the training room without an opening ambush and darkness returns', async ({ page }, testInfo) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await startWithKeyboard(page)
  await expect(page.getByRole('meter', { name: 'Noise intensity' })).toHaveCount(0)
  const idle = await scanColors(page)
  expect(idle.monster).toBeLessThan(8)
  const darkReturns = idle.total
  expect(darkReturns).toBeLessThan(20)

  await page.keyboard.press('Space')
  await expect(page.getByRole('status')).toHaveText('Pulses sent · 1')
  await expect.poll(async () => (await scanColors(page)).total, { timeout: 2000, intervals: [80, 120, 150] }).toBeGreaterThan(100)
  await page.screenshot({ path: testInfo.outputPath('manual-wave.png') })
  // The environment (and any revealed monster clouds) fades back to dark.
  await expect.poll(async () => (await scanColors(page)).total, { timeout: 6500 }).toBeLessThanOrEqual(darkReturns + 2)
  expect(errors).toEqual([])
})

test('supports keyboard-only movement, pause, resume and restart', async ({ page }) => {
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
  await expect(page.getByLabel('Delivery objective')).toBeVisible()
  await expect(page.locator('.readout')).toBeEmpty()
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

  await startWithKeyboard(page, true)
  await expect.poll(() => page.evaluate(() => window.echoMicrophoneRequests)).toBe(1)
  await expect(page.getByRole('meter', { name: 'Noise intensity' })).toHaveCount(0)
  await page.keyboard.press('Space')
  await expect(page.getByRole('status')).toContainText('1')
})

test('walks from the training room to the forest and back', async ({ page }, testInfo) => {
  test.setTimeout(60_000)
  const time = new Date()
  await page.clock.install({ time })
  await page.clock.pauseAt(new Date(time.valueOf() + 1000))
  await startWithKeyboard(page)
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  await page.clock.runFor(3000)
  await page.keyboard.up('w')
  await page.keyboard.up('Shift')
  await page.keyboard.down('s')
  await page.clock.runFor(200)
  await page.keyboard.up('s')
  await page.keyboard.down('Shift')
  await page.keyboard.down('d')
  await page.clock.runFor(2100)
  await page.keyboard.up('d')
  await page.keyboard.up('Shift')
  await expect(page.getByText('Forest trail', { exact: true })).toBeVisible()
  await page.keyboard.down('ArrowRight')
  await page.clock.runFor(900)
  await page.keyboard.up('ArrowRight')
  await page.keyboard.press('Space')
  await page.clock.runFor(250)
  expect((await scanColors(page)).cyan).toBeGreaterThan(80)
  await page.screenshot({ path: testInfo.outputPath('forest-scan.png') })
  await page.keyboard.down('s')
  await page.clock.runFor(1800)
  await page.keyboard.up('s')
  await expect(page.locator('.location')).toHaveCount(0)
})

test('walking sends cyan pulses and a nearby panel returns amber', async ({ page }, testInfo) => {
  const time = new Date()
  await page.clock.install({ time })
  await page.clock.pauseAt(new Date(time.valueOf() + 1000))
  await startWithKeyboard(page)

  // Walk forward then strafe right using WASD (arrows only turn).
  await page.keyboard.down('w')
  await page.clock.runFor(310)
  await page.keyboard.up('w')
  await page.keyboard.down('d')
  await page.clock.runFor(410)
  await page.keyboard.up('d')

  let cyan = 0
  for (let frame = 0; frame < 5; frame++) {
    await page.clock.runFor(55)
    cyan = Math.max(cyan, (await scanColors(page)).cyan)
  }
  expect(cyan).toBeGreaterThan(20)

  await startWithKeyboard(page)
  await page.keyboard.down('d')
  await page.clock.runFor(410)
  await page.keyboard.up('d')
  await page.keyboard.down('ArrowRight')
  await page.clock.runFor(240)
  await page.keyboard.up('ArrowRight')
  await page.clock.runFor(600)
  expect((await scanColors(page)).warm).toBeLessThan(5)
  await page.keyboard.press('e')
  let amber = 0
  for (let frame = 0; frame < 5; frame++) {
    await page.clock.runFor(38)
    const warm = (await scanColors(page)).warm
    if (warm > amber) {
      amber = warm
      await page.screenshot({ path: testInfo.outputPath('control-panel-wave.png') })
    }
  }
  expect(amber).toBeGreaterThan(30)
})

test('a nearby idle hunter takes one heart and a new run restores all five', async ({ page }) => {
  test.setTimeout(60_000)
  await page.addInitScript(() => {
    Object.defineProperty(crypto, 'getRandomValues', {
      value: (array: Uint32Array) => { array.fill(0); return array },
    })
  })
  const time = new Date()
  await page.clock.install({ time })
  await page.clock.pauseAt(new Date(time.valueOf() + 1000))
  await startWithKeyboard(page)
  const hearts = page.getByRole('meter', { name: 'Hearts' })
  await expect(hearts).toHaveAttribute('aria-valuenow', '5')
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  await page.clock.runFor(2025)
  await page.keyboard.up('w')
  await page.keyboard.press('Space')
  await page.clock.runFor(1650)
  await page.keyboard.down('a')
  await page.clock.runFor(1530)
  await page.keyboard.up('a')
  await page.keyboard.up('Shift')
  await page.clock.runFor(750)
  await expect(hearts).toHaveAttribute('aria-valuenow', '4')
  await expect(page.locator('.awareness')).toContainText('Pursuit')
  await page.keyboard.down('Shift')
  await page.keyboard.down('a')
  await page.clock.runFor(450)
  await page.keyboard.up('a')
  await page.keyboard.up('Shift')
  expect(Number(await hearts.getAttribute('aria-valuenow'))).toBeLessThan(5)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Restart' }).focus()
  await page.keyboard.press('Enter')
  await expect(hearts).toHaveAttribute('aria-valuenow', '5')
})

test('starts quietly and escalates repeated signals near a hunter', async ({ page }, testInfo) => {
  test.setTimeout(180_000)
  // Replay a known patrol layout for this scripted hearing scenario.
  await page.addInitScript(() => {
    Object.defineProperty(crypto, 'getRandomValues', {
      value: (array: Uint32Array) => { array.fill(0); return array },
    })
  })
  const time = new Date()
  await page.clock.install({ time })
  await page.clock.pauseAt(new Date(time.valueOf() + 1000))
  await startWithKeyboard(page)
  await page.clock.runFor(26_000)
  await expect(page.locator('.awareness')).toContainText('Undetected')
  expect((await scanColors(page)).monster).toBeLessThan(8)
  await page.keyboard.press('Space')
  await page.clock.runFor(300)
  await expect(page.locator('.awareness')).toContainText('Undetected')
  await expect(page.getByRole('meter', { name: 'Noise intensity' })).toHaveCount(0)

  // Reach the corridor beside the northern hunter, without sprinting.
  await page.keyboard.down('w')
  await page.clock.runFor(5000)
  await page.keyboard.up('w')
  const observed = new Set<string>()
  let capturedPursuit = false
  for (let pulse = 0; pulse < 9; pulse++) {
    await page.keyboard.press('Space')
    await page.clock.runFor(600)
    const awareness = await page.locator('.awareness > span').innerText()
    observed.add(awareness)
    if (awareness === 'Pursuit' && !capturedPursuit) {
      await page.screenshot({ path: testInfo.outputPath('pursuit.png') })
      capturedPursuit = true
    }
  }
  // The open bridge lets the hunter acquire this nearby player by sight or sound.
  expect(observed.has('Pursuit')).toBe(true)
  // Break contact before falling silent. Staying in striking range can be fatal.
  await page.keyboard.down('Shift')
  await page.keyboard.down('s')
  await page.clock.runFor(2200)
  await page.keyboard.up('s')
  await page.keyboard.up('Shift')
  await page.clock.runFor(12_000)
  await expect(page.locator('.awareness')).not.toContainText('Pursuit')
})

test('the mouse turns the scene with pointer lock denied', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.requestPointerLock = () => Promise.reject(new Error('Pointer lock disabled for test'))
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Enter' }).click()
  await page.getByRole('button', { name: 'Play without microphone' }).click()
  await expect(page.getByLabel('Delivery objective')).toBeVisible()
  await expect(page.locator('.readout')).toBeEmpty()
  expect(await page.evaluate(() => document.pointerLockElement)).toBeNull()
  // Compare revealed geometry after a horizontal sweep, independent of creature position.
  await page.keyboard.press('Space')
  await page.waitForTimeout(300)
  const before = await page.locator('canvas.view').screenshot()
  await page.mouse.move(400, 280)
  await page.mouse.move(870, 280)
  const after = await page.locator('canvas.view').screenshot()
  expect(before.equals(after)).toBe(false)
})

test('holds the voice reveal during sustained speech and pulses once for a short sound', async ({ page }) => {
  test.setTimeout(60_000)
  const time = new Date()
  await page.clock.install({ time })
  await page.clock.pauseAt(new Date(time.valueOf() + 1000))
  await page.addInitScript(() => {
    const input = { rms: 0 }
    window.addEventListener('mock-voice', (event) => {
      input.rms = (event as CustomEvent<number>).detail
    })
    navigator.mediaDevices.getUserMedia = async () => {
      const fixture = new AudioContext()
      return fixture.createMediaStreamDestination().stream
    }
    AnalyserNode.prototype.getFloatTimeDomainData = (buffer) => buffer.fill(input.rms)
  })
  await startWithKeyboard(page, true)
  // Calibrate while paused so the machinery cycle does not overlap this scan check.
  await page.keyboard.press('Escape')
  await page.clock.runFor(950)
  await expect(page.getByRole('meter', { name: 'Microphone input level' })).toHaveAttribute('value', '0')
  await page.getByRole('button', { name: 'Resume' }).focus()
  await page.keyboard.press('Enter')
  const emitted = page.getByRole('meter', { name: 'Noise intensity' })
  await expect(emitted).toHaveAttribute('value', '0')
  const sound = (level: number) => page.evaluate((detail) => {
    window.dispatchEvent(new CustomEvent('mock-voice', { detail }))
  }, level)

  const mic = page.getByRole('meter', { name: 'Microphone input level' })
  const level = async () => Number(await mic.getAttribute('value'))
  await sound(0.005)
  await page.clock.runFor(200)
  expect(await level()).toBe(0)
  await sound(0.0086)
  await page.clock.runFor(350)
  const quietLevel = await level()
  expect(quietLevel).toBeGreaterThan(0)
  await sound(0.06)
  await page.clock.runFor(700)
  expect(await level()).toBeGreaterThan(quietLevel)
  expect(Number(await emitted.getAttribute('value'))).toBeGreaterThan(0.5)
  expect((await scanColors(page)).total).toBeGreaterThan(100)
  await page.clock.runFor(1800)
  expect((await scanColors(page)).total).toBeGreaterThan(100)
  await expect(page.getByLabel('Delivery objective')).toBeVisible()
  await expect(page.locator('.readout')).toBeEmpty()
  await sound(0)
  await page.clock.runFor(500)
  expect(await level()).toBe(0)
  expect((await scanColors(page)).total).toBeLessThan(30)

  await sound(0.06)
  await page.clock.runFor(65)
  await sound(0)
  await page.clock.runFor(450)
  await expect(page.getByRole('status')).toContainText('1')
  expect((await scanColors(page)).total).toBeGreaterThan(100)
})
