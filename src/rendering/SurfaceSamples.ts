import { forestBounds, seededRandom, trailDistance, trees } from '../world/Forest'
import { buildingWalls, ceilings, controlPanelBlock, doorHeader, doorJambs, floors, postBlocks, rockBlocks } from '../world/Level'
import type { Block, Point } from '../world/Level'

export type SurfaceSample = Point & { normal: Point; tone: number }
const structure = 0
const route = 1
const foliage = 2
const marker = 3
export const surfaceInset = 0.018

const up = { x: 0, y: 1, z: 0 }
const down = { x: 0, y: -1, z: 0 }

function latticeNoise(x: number, y: number, z: number): number {
  const hash = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)
  return ((Math.imul(hash ^ (hash >>> 13), 1274126177) >>> 0) / 4294967296)
}

function spatialNoise({ x, y, z }: Point, scale: number): number {
  x *= scale
  y *= scale
  z *= scale
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const iz = Math.floor(z)
  const ease = (t: number) => t * t * (3 - 2 * t)
  const u = ease(x - ix)
  const v = ease(y - iy)
  const w = ease(z - iz)
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t
  const slice = (k: number) => lerp(
    lerp(latticeNoise(ix, iy, k), latticeNoise(ix + 1, iy, k), u),
    lerp(latticeNoise(ix, iy + 1, k), latticeNoise(ix + 1, iy + 1, k), u),
    v,
  )
  return lerp(slice(iz), slice(iz + 1), w)
}

function coverage(point: Point): number {
  const patch = 0.7 * spatialNoise(point, 1.25) + 0.3 * spatialNoise(point, 3.1)
  const contrast = Math.min(1, Math.max(0, 0.5 + (patch - 0.5) * 1.4))
  return 0.06 + 0.84 * contrast ** 1.45
}


function joinedWalls(walls: readonly Block[]): Block[] {
  const continuous: Block[] = []
  const lines = new Map<string, { axis: 'x' | 'z'; blocks: Block[] }>()
  for (const block of walls) {
    const { min, max } = block
    const fixed = max.x - min.x < 0.2 ? 'x' : max.z - min.z < 0.2 ? 'z' : undefined
    if (!fixed) {
      continuous.push(block)
      continue
    }
    const key = [fixed, min[fixed], max[fixed], min.y, max.y].join(',')
    const line = lines.get(key)
    if (line) line.blocks.push(block)
    else lines.set(key, { axis: fixed === 'x' ? 'z' : 'x', blocks: [block] })
  }

  for (const { axis, blocks } of lines.values()) {
    blocks.sort((a, b) => a.min[axis] - b.min[axis])
    let run = blocks[0]!
    for (const next of blocks.slice(1)) {
      if (next.min[axis] <= run.max[axis]) {
        run = { min: run.min, max: { ...run.max, [axis]: Math.max(run.max[axis], next.max[axis]) } }
      } else {
        continuous.push(run)
        run = next
      }
    }
    continuous.push(run)
  }
  return continuous
}

export function sampleSurfaces(seed = 701): SurfaceSample[] {
  const points: SurfaceSample[] = []
  const random = seededRandom(seed)
  const inset = surfaceInset

  function sampleArea(area: number, density: number, candidate: () => void) {
    const budget = area * density
    // Stochastic rounding keeps even tiny details proportional to surface area.
    const count = Math.floor(budget + random())
    for (let i = 0; i < count; i++) candidate()
  }

  function face(
    width: number, height: number, density: number, normal: Point, tone: number,
    position: (u: number, v: number) => Point, emphasizeEdges = false,
  ) {
    sampleArea(width * height, density, () => {
      const u = random() * width
      const v = random() * height
      const point = position(u, v)
      const edgeDistance = Math.min(u, width - u, v, height - v)
      const edgeBoost = emphasizeEdges ? 0.27 * Math.max(0, 1 - edgeDistance / 0.16) : 0
      if (random() < coverage(point) + edgeBoost) points.push({ x: point.x, y: point.y, z: point.z, normal, tone })
    })
  }

  function sampleBlock({ min, max }: Block, tone: number, density: number) {
    const width = max.x - min.x
    const depth = max.z - min.z
    const height = max.y - min.y
    for (const sign of [-1, 1]) {
      const x = sign < 0 ? min.x - inset : max.x + inset
      const z = sign < 0 ? min.z - inset : max.z + inset
      face(depth, height, density, { x: sign, y: 0, z: 0 }, tone,
        (u, v) => ({ x, y: min.y + v, z: min.z + u }), true)
      face(width, height, density, { x: 0, y: 0, z: sign }, tone,
        (u, v) => ({ x: min.x + u, y: min.y + v, z }), true)
    }
    face(width, depth, density, up, tone, (u, v) => ({ x: min.x + u, y: max.y + inset, z: min.z + v }), true)
    if (min.y > 0) {
      face(width, depth, density, down, tone, (u, v) => ({ x: min.x + u, y: min.y - inset, z: min.z + v }), true)
    }
  }

  for (const { x, z, size } of floors) {
    face(size, size, 530, up, route, (u, v) => ({ x: x + u - size / 2, y: inset, z: z + v - size / 2 }))
  }
  for (const { min, max } of ceilings) {
    for (const [y, normal] of [[min.y - inset, down], [max.y + inset, up]] as const) {
      face(max.x - min.x, max.z - min.z, 200, normal, structure, (u, v) => ({ x: min.x + u, y, z: min.z + v }))
    }
  }
  for (const wall of joinedWalls(buildingWalls)) {
    sampleBlock(wall, wall === controlPanelBlock ? marker : structure, 420)
  }
  for (const edge of [...doorJambs, doorHeader, ...postBlocks]) sampleBlock(edge, marker, 570)
  for (const rock of rockBlocks) sampleBlock(rock, structure, 340)

  const { west, east, north, south } = forestBounds
  sampleArea((east - west) * (south - north), 390, () => {
    const point = { x: west + random() * (east - west), y: inset, z: north + random() * (south - north) }
    if (random() >= coverage(point)) return
    const edge = 1.06 + 0.34 * spatialNoise(point, 1.7)
    const onTrail = trailDistance(point.x, point.z) < edge
    if (onTrail || random() < 0.13) {
      points.push({ x: point.x, y: point.y, z: point.z, normal: up, tone: onTrail ? route : structure })
    }
  })

  function triangle(a: Point, b: Point, c: Point, density: number, tone: number) {
    const ab = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }
    const ac = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z }
    const nx = ab.y * ac.z - ab.z * ac.y
    const ny = ab.z * ac.x - ab.x * ac.z
    const nz = ab.x * ac.y - ab.y * ac.x
    const doubleArea = Math.hypot(nx, ny, nz)
    if (doubleArea === 0) return
    const normal = { x: nx / doubleArea, y: ny / doubleArea, z: nz / doubleArea }
    sampleArea(doubleArea * 0.5, density, () => {
      const root = Math.sqrt(random())
      const v = root * random()
      const u = root - v
      const point = {
        x: a.x + u * ab.x + v * ac.x,
        y: a.y + u * ab.y + v * ac.y,
        z: a.z + u * ab.z + v * ac.z,
      }
      if (random() < coverage(point)) points.push({ x: point.x, y: point.y, z: point.z, normal, tone })
    })
  }

  for (const { x, z, radius, height } of trees) {
    const sides = 12
    const ring = (y: number, width: number, roughness: number) => Array.from({ length: sides }, (_, i) => {
      const angle = (i + (random() - 0.5) * 0.36) * Math.PI * 2 / sides
      const reach = width * (1 + (random() - 0.5) * roughness)
      return {
        x: x + Math.cos(angle) * reach,
        y: y + (random() - 0.5) * width * roughness * 0.44,
        z: z + Math.sin(angle) * reach,
      }
    })

    const trunkBase = ring(0.025, radius * 1.08, 0.11)
    const trunkTop = ring(height * 0.9, radius * 0.81, 0.18)
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides
      triangle(trunkBase[i]!, trunkTop[i]!, trunkBase[j]!, 140, structure)
      triangle(trunkBase[j]!, trunkTop[i]!, trunkTop[j]!, 140, structure)
    }

    for (let tier = 0; tier < 4; tier++) {
      const branchHeight = height * (0.36 + tier * 0.145)
      const branchWidth = height * (0.235 - tier * 0.047)
      const tips = ring(branchHeight, branchWidth, 0.65)
      const crown = {
        x: x + (random() - 0.5) * branchWidth * 0.38,
        y: branchHeight + height * (0.24 - tier * 0.01),
        z: z + (random() - 0.5) * branchWidth * 0.38,
      }
      for (let i = 0; i < sides; i++) {
        triangle(tips[i]!, crown, tips[(i + 1) % sides]!, 96, foliage)
      }
    }
  }

  return points
}
