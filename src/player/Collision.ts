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

const segmentEpsilon = 1e-9

export function segmentBlocked(origin: Point, target: Point, blocks: readonly Block[]): boolean {
  const x = origin.x, y = origin.y, z = origin.z
  const dx = target.x - x, dy = target.y - y, dz = target.z - z
  const ix = Math.abs(dx) < segmentEpsilon ? 0 : 1 / dx
  const iy = Math.abs(dy) < segmentEpsilon ? 0 : 1 / dy
  const iz = Math.abs(dz) < segmentEpsilon ? 0 : 1 / dz

  // Inverse directions are shared across every box tested by this scan ray.
  for (const { min, max } of blocks) {
    let entry = 0
    let exit = 1
    if (iy) {
      entry = Math.max(entry, ((iy > 0 ? min.y : max.y) - y) * iy)
      exit = Math.min(exit, ((iy > 0 ? max.y : min.y) - y) * iy)
      if (exit < entry) continue
    } else if (y < min.y || y > max.y) continue

    if (ix) {
      entry = Math.max(entry, ((ix > 0 ? min.x : max.x) - x) * ix)
      exit = Math.min(exit, ((ix > 0 ? max.x : min.x) - x) * ix)
      if (exit < entry) continue
    } else if (x < min.x || x > max.x) continue

    if (iz) {
      entry = Math.max(entry, ((iz > 0 ? min.z : max.z) - z) * iz)
      exit = Math.min(exit, ((iz > 0 ? max.z : min.z) - z) * iz)
      if (exit < entry) continue
    } else if (z < min.z || z > max.z) continue

    if (entry < 0.99999 && exit > 0.00001) return true
  }
  return false
}
