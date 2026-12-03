import { expect, test } from '@playwright/test'
import { routeTo } from '../../src/creatures/Navigation'
import { logoDestination } from '../../src/world/DeliveryObjective'

test.use({ viewport: { width: 1100, height: 700 }, reducedMotion: 'reduce' })

test('picks up a scanned Kiro logo, broadcasts while carried, pauses and resets', async ({ page }, testInfo) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  const time = new Date()
  await page.clock.install({ time })
  await page.clock.pauseAt(new Date(time.valueOf() + 1000))
  await page.goto('/')
  await page.getByRole('button', { name: 'Enter', exact: true }).focus()
  await page.keyboard.press('Enter')
  await page.clock.runFor(200)
  const mission = page.getByLabel('Delivery objective')
  await expect(mission).toContainText('Find the Kiro logo')
  await page.keyboard.press('Space')
  await page.clock.runFor(500)
  await page.screenshot({ path: testInfo.outputPath('kiro-pickup.png') })
  await page.keyboard.down('w')
  await page.clock.runFor(400)
  await page.keyboard.up('w')
  await page.keyboard.press('e')
  await page.clock.runFor(250)
  await expect(mission).toContainText('Carry Kiro to the forest clearing')
  await page.screenshot({ path: testInfo.outputPath('kiro-carried.png') })
  await page.clock.runFor(5100)
  await expect(page.getByRole('meter', { name: 'Noise intensity' })).toHaveAttribute('value', /0\.[5-8]/)
  const beforePause = await mission.textContent()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible()
  await page.clock.runFor(20000)
  await page.getByRole('button', { name: 'Resume', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(mission).toHaveText(beforePause!)
  await page.clock.runFor(200)
  expect(Number(await page.getByRole('meter', { name: 'Noise intensity' }).getAttribute('value'))).toBeGreaterThan(0.3)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Restart', exact: true }).focus()
  await page.keyboard.press('Enter')
  await page.clock.runFor(200)
  await expect(mission).toContainText('Find the Kiro logo')
  expect(errors).toEqual([])
})

test('carries Kiro along a real keyboard route to extraction and starts a fresh run', async ({ page }, testInfo) => {
  test.setTimeout(150000)
  const time = new Date()
  await page.clock.install({ time })
  await page.clock.pauseAt(new Date(time.valueOf() + 1000))
  await page.goto('/')
  await page.getByRole('button', { name: 'Enter', exact: true }).focus()
  await page.keyboard.press('Enter')
  await page.clock.runFor(100)
  await page.keyboard.down('w')
  await page.clock.runFor(900)
  await page.keyboard.up('w')
  await page.keyboard.press('e')
  await page.clock.runFor(200)
  await expect(page.getByLabel('Delivery objective')).toContainText('Carry Kiro')

  // Follow the navigation graph through ordinary inputs, merging straight runs.
  const route = routeTo({ x: 0, z: 1 }, logoDestination)
  expect(route.length).toBeGreaterThan(0)
  const turns = route.filter((point, index) => {
    const before = route[index - 1]
    const after = route[index + 1]
    return !before || !after || (point.x - before.x) * (after.z - point.z) !== (point.z - before.z) * (after.x - point.x)
  })
  await page.keyboard.down('Shift')
  for (let index = 1; index < turns.length; index++) {
    const from = turns[index - 1]!
    const to = turns[index]!
    const dx = to.x - from.x
    const dz = to.z - from.z
    const key = Math.abs(dx) > Math.abs(dz) ? dx > 0 ? 'd' : 'a' : dz > 0 ? 's' : 'w'
    await page.keyboard.down(key)
    await page.clock.runFor(Math.round(Math.hypot(dx, dz) / 4.7 * 1000))
    await page.keyboard.up(key)
  }
  await page.keyboard.up('Shift')
  await page.clock.runFor(200)
  await expect(page.getByLabel('Delivery objective')).toContainText('E to deliver Kiro')
  await page.keyboard.press('e')
  await expect(page.getByRole('heading', { name: 'Kiro delivered' })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('kiro-delivered.png') })
  await page.getByRole('button', { name: 'New run', exact: true }).focus()
  await page.keyboard.press('Enter')
  await page.clock.runFor(200)
  await expect(page.getByLabel('Delivery objective')).toContainText('Find the Kiro logo')
})
