import type { GroundPoint } from './Level'

export const forestBounds = { west: 7, east: 43, north: -26, south: 6 }

const junction = { x: 16, z: -10 }
const clearing = { x: 33, z: -10 }
export const trailRoutes: readonly (readonly GroundPoint[])[] = [
  [{ x: 7, z: -10 }, junction],
  [junction, { x: 21, z: -17 }, { x: 29, z: -19 }, { x: 35, z: -16 }, clearing],
  [junction, { x: 21, z: -4 }, { x: 27, z: -1 }, { x: 34, z: -4 }, clearing],
]

export const entranceTrails: readonly (readonly GroundPoint[])[] = [
  [{ x: 7, z: -18 }, { x: 13, z: -18 }, { x: 21, z: -17 }],
  [{ x: 7, z: -4 }, { x: 13, z: -4 }, { x: 21, z: -4 }],
]

export function trailDistance(x: number, z: number): number {
  let distance = Infinity
  for (const edge of [...trailRoutes, ...entranceTrails]) {
    for (let index = 1; index < edge.length; index++) {
      const start = edge[index - 1]!
      const end = edge[index]!
      const dx = end.x - start.x
      const dz = end.z - start.z
      const t = Math.min(1, Math.max(0, ((x - start.x) * dx + (z - start.z) * dz) / (dx * dx + dz * dz)))
      distance = Math.min(distance, Math.hypot(x - start.x - dx * t, z - start.z - dz * t))
    }
  }
  return distance
}

export function seededRandom(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

const random = seededRandom(24817)
const gridStep = 3.8
export type Tree = GroundPoint & { radius: number; height: number }

export const trees: Tree[] = []
for (let z = forestBounds.north + 1.2; z < forestBounds.south - 1.5; z += gridStep) {
  for (let x = forestBounds.west + 1.4; x < forestBounds.east - 1.5; x += gridStep) {
    const px = x + (random() - 0.5) * 2.1
    const pz = z + (random() - 0.5) * 2.1
    if (trailDistance(px, pz) < 1.65 || Math.hypot(px - clearing.x, pz - clearing.z) < 4.1) continue
    trees.push({ x: px, z: pz, radius: 0.15 + random() * 0.22, height: 3.9 + random() * 4.7 })
  }
}

export const trailPosts = [
  { x: 8.4, z: -11.16 }, { x: 8.4, z: -8.84 },
  { x: 13.9, z: -11.14 }, { x: 13.9, z: -8.86 },
  { x: 20.5, z: -15.3 }, { x: 20.1, z: -3.5 },
  { x: 27.8, z: -17.5 }, { x: 28.5, z: -2.4 },
  { x: 35.7, z: -13.2 }, { x: 34.9, z: -6.8 },
]

export const forestRocks = [
  { x: 11.2, z: -13, width: 1.1, depth: 1.55, height: 0.68 },
  { x: 18.4, z: -9.5, width: 1.6, depth: 1.1, height: 0.9 },
  { x: 30.2, z: -11.5, width: 1.15, depth: 0.8, height: 0.65 },
  { x: 35.5, z: -10.4, width: 1.45, depth: 1.6, height: 1.15 },
  { x: 24.2, z: -21.1, width: 1.8, depth: 1.1, height: 0.75 },
]

export function areaAt({ x, z }: GroundPoint) {
  if (x < forestBounds.west) return 'Facility'
  return Math.hypot(x - clearing.x, z - clearing.z) < 4.1 ? 'Forest clearing' : 'Forest trail'
}
