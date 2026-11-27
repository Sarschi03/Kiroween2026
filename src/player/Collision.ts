import type { Block, GroundPoint, Point } from '../world/Level'

export function moveWithCollision(
  position: GroundPoint, delta: GroundPoint, radius: number, blocks: readonly Block[],
): GroundPoint {
  const blocked = (x: number, z: number) => blocks.some(({ min, max }) => {
    const dx = x - Math.max(min.x, Math.min(max.x, x))
    const dz = z - Math.max(min.z, Math.min(max.z, z))
    return dx * dx + dz * dz < radius * radius
  })
  let { x, z } = position
  const steps = Math.max(1, Math.ceil(Math.hypot(delta.x, delta.z) / (radius / 2)))
  const dx = delta.x / steps
  const dz = delta.z / steps
  for (let step = 0; step < steps; step++) {
    if (!blocked(x + dx, z)) x += dx
    if (!blocked(x, z + dz)) z += dz
  }
  return { x, z }
}

const axes = ['x', 'y', 'z'] as const

export function segmentBlocked(origin: Point, target: Point, blocks: readonly Block[]): boolean {
  return blocks.some(({ min, max }) => {
    let entry = 0
    let exit = 1
    for (const axis of axes) {
      const delta = target[axis] - origin[axis]
      if (Math.abs(delta) < 1e-9) {
        if (origin[axis] < min[axis] || origin[axis] > max[axis]) return false
        continue
      }
      const near = (min[axis] - origin[axis]) / delta
      const far = (max[axis] - origin[axis]) / delta
      entry = Math.max(entry, Math.min(near, far))
      exit = Math.min(exit, Math.max(near, far))
      if (exit < entry) return false
    }
    return entry < 0.99999 && exit > 0.00001
  })
}
