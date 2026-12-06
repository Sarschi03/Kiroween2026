import { expect, test, type Page } from '@playwright/test'
import { routeTo } from '../../src/creatures/Navigation'
import { logoDestination } from '../../src/world/DeliveryObjective'
import type { GroundPoint } from '../../src/world/Level'

test.use({ viewport: { width: 800, height: 450 }, reducedMotion: 'reduce' })

async function move(page: Page, key: string, distance: number) {
  await page.keyboard.down('Shift')
  await page.keyboard.down(key)
  await page.clock.runFor(Math.round(distance / 4.7 * 1000))
  await page.keyboard.up(key)
  await page.keyboard.up('Shift')
}

function straightRuns(route: GroundPoint[]) {
  return route.filter((point, index) => {
    const before = route[index - 1]
    const after = route[index + 1]
    return !before || !after || (point.x - before.x) * (after.z - point.z) !== (point.z - before.z) * (after.x - point.x)
  })
}

async function follow(page: Page, route: GroundPoint[]) {
  for (let i = 0; i < route.length; i++) {
    const target = route[i]!
    const previous = route[i - 1]
    const axes = previous && previous.x === target.x ? ['z', 'x'] as const : ['x', 'z'] as const
    for (const axis of axes) {
      // Read the map's player marker to correct fixed-clock step rounding.
      const current = await page.evaluate(() => (window as Window & { mapPlayer?: GroundPoint }).mapPlayer!)
      const delta = target[axis] - current[axis]
      if (Math.abs(delta) > 0.065) {
        const key = axis === 'x' ? delta > 0 ? 'd' : 'a' : delta > 0 ? 's' : 'w'
        await move(page, key, Math.abs(delta))
      }
    }
  }
}

test('inspects the locked exit, installs KIRO Core, escapes after power-up and restarts', async ({ page }) => {
  test.setTimeout(180_000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  await page.addInitScript(() => {
    const translate = CanvasRenderingContext2D.prototype.translate
    CanvasRenderingContext2D.prototype.translate = function (x, y) {
      if (this.canvas.classList.contains('minimap-canvas')) {
        (window as Window & { mapPlayer?: GroundPoint }).mapPlayer = { x: (x - 12) / 3.9 - 12, z: (y - 10) / 3.9 - 26 }
      }
      translate.call(this, x, y)
    }
    Object.defineProperty(crypto, 'getRandomValues', {
      value: (array: Uint32Array) => { array.fill(0); return array },
    })
  })
  const time = new Date()
  await page.clock.install({ time })
  await page.clock.pauseAt(new Date(time.valueOf() + 1000))
  await page.goto('/')
  await page.getByRole('button', { name: 'Enter', exact: true }).focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await page.clock.runFor(250)
  const mission = page.getByLabel('Delivery objective')
  await expect(mission).toContainText('Awakening')
  await move(page, 'w', 9.5)
  await page.keyboard.press('e')
  await page.keyboard.press('Space')
  await page.clock.runFor(1300)
  await expect(mission).toContainText('Exit has no power')
  await move(page, 'a', 7.3)
  await move(page, 'w', 2)
  await page.keyboard.press('e')
  await page.clock.runFor(250)
  await expect(mission).toContainText('Carry the KIRO Core')

  // Leave the hunter's room before waiting for a broadcast.
  await move(page, 's', 2)
  await page.keyboard.press('Space')
  await page.clock.runFor(1300)
  await move(page, 'd', 7.3)
  await move(page, 'w', 4)
  // Allow a cargo broadcast, then pause without advancing the simulation.
  await page.clock.runFor(5100)
  await expect(page.getByRole('meter', { name: 'Noise intensity' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible()
  await page.clock.runFor(2000)
  await page.getByRole('button', { name: 'Resume', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(mission).toContainText('Carry the KIRO Core')

  const eastRoute = straightRuns(routeTo({ x: 0, z: -10 }, logoDestination))
  expect(eastRoute.length).toBeGreaterThan(1)
  await follow(page, eastRoute)
  await page.clock.runFor(250)
  await expect(mission).toContainText('Press E to install the KIRO Core')
  await page.keyboard.press('e')
  await page.clock.runFor(250)
  await expect(mission).toContainText('Emergency systems restoring')
  await expect(page.getByRole('heading', { name: 'You escaped' })).toHaveCount(0)

  await follow(page, [...eastRoute].reverse())
  // Keep moving while power restores. A hunter can now follow a visible player.
  await follow(page, [{ x: 0, z: 4 }])
  for (let lap = 0; lap < 5; lap++) {
    await follow(page, [{ x: 4, z: 4 }, { x: 4, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 4 }])
  }
  await follow(page, [{ x: 0, z: -5.7 }])
  await page.clock.runFor(250)
  await expect(mission).toContainText('Press E to escape')
  await page.keyboard.press('e')
  await expect(page.getByRole('heading', { name: 'You escaped' })).toBeVisible()
  await expect(page.getByText('Hearts left')).toBeVisible()
  await page.getByRole('button', { name: 'New run', exact: true }).focus()
  await page.keyboard.press('Enter')
  await page.clock.runFor(250)
  await expect(mission).toContainText('Awakening')
  await expect(page.getByRole('meter', { name: 'Hearts' })).toHaveAttribute('aria-valuenow', '5')
  expect(errors).toEqual([])
})
