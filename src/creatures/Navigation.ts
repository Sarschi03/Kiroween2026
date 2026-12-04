import { segmentBlocked } from '../player/Collision'
import { walls } from '../world/Level'
import type { GroundPoint } from '../world/Level'

export const monsterRadius = 0.24

const point = ({ x, z }: GroundPoint) => ({ x, y: 0.5, z })

/** Clearance = walls expanded by the creature radius. Rebuilt on invalidation. */
let clearance = buildClearance()

function buildClearance() {
  return walls.map((wall) => {
    const { min, max } = wall
    const box = {
      min: { x: min.x - monsterRadius, y: 0, z: min.z - monsterRadius },
      max: { x: max.x + monsterRadius, y: 1, z: max.z + monsterRadius },
    }
    return { wall, box }
  })
}

export function canWalk(from: GroundPoint, to: GroundPoint) {
  const start = point(from)
  const end = point(to)
  const minX = Math.min(from.x, to.x), maxX = Math.max(from.x, to.x)
  const minZ = Math.min(from.z, to.z), maxZ = Math.max(from.z, to.z)
  return clearance.every(({ wall, box }) => {
    if (box.min.x > maxX || box.max.x < minX || box.min.z > maxZ || box.max.z < minZ) return true
    if (!segmentBlocked(start, end, [box])) return true

    // A circular body can pass through the unused corners of an expanded box.
    const { min, max } = wall
    if (segmentBlocked(start, end, [
      { min: { ...box.min, x: min.x }, max: { ...box.max, x: max.x } },
      { min: { ...box.min, z: min.z }, max: { ...box.max, z: max.z } },
    ])) return false
    const dx = to.x - from.x
    const dz = to.z - from.z
    const lengthSquared = dx * dx + dz * dz
    for (const x of [min.x, max.x]) {
      for (const z of [min.z, max.z]) {
        const along = lengthSquared ? ((x - from.x) * dx + (z - from.z) * dz) / lengthSquared : 0
        const t = Math.min(1, Math.max(0, along))
        if (Math.hypot(from.x + t * dx - x, from.z + t * dz - z) < monsterRadius) return false
      }
    }
    return true
  })
}

/**
 * Drop the clearance snapshot and the route graph. Call whenever the live
 * `walls` array changes (moving doors and gates toggle their blocks).
 * The graph is rebuilt lazily on the next routeTo call.
 */
export function invalidateNavigation() {
  clearance = buildClearance()
  links.clear()
}

// ── Grid graph ─────────────────────────────────────────────────────────────
const step = 0.5
// Covers the expanded west wing (to x = -11), the whole facility and forest.
const minX = -12
const minZ = -28
const width = 116
const height = 70
const nodes = Array.from({ length: width * height }, (_, i) => ({
  x: minX + (i % width) * step,
  z: minZ + Math.floor(i / width) * step,
}))
const links = new Map<number, number[]>()

function neighbors(i: number) {
  const cached = links.get(i)
  if (cached) return cached
  const node = nodes[i]!
  const x = i % width
  const z = Math.floor(i / width)
  const adjacent: number[] = []
  if (canWalk(node, node)) {
    if (x > 0) adjacent.push(i - 1)
    if (x < width - 1) adjacent.push(i + 1)
    if (z > 0) adjacent.push(i - width)
    if (z < height - 1) adjacent.push(i + width)
  }
  const reachable = adjacent.filter((next) => canWalk(nodes[next]!, nodes[next]!) && canWalk(node, nodes[next]!))
  links.set(i, reachable)
  return reachable
}

function closestNode(position: GroundPoint): number {
  const x = Math.round((position.x - minX) / step)
  const z = Math.round((position.z - minZ) / step)
  let best = -1
  let distance = Infinity
  for (let dx = -3; dx <= 3; dx++) {
    for (let dz = -3; dz <= 3; dz++) {
      if (x + dx < 0 || x + dx >= width || z + dz < 0 || z + dz >= height) continue
      const i = (z + dz) * width + x + dx

      const node = nodes[i]!
      const d = Math.hypot(position.x - node.x, position.z - node.z)
      if (d < distance && canWalk(position, node) && neighbors(i).length) {
        best = i
        distance = d
      }
    }
  }
  return best
}

export function routeTo(from: GroundPoint, to: GroundPoint): GroundPoint[] {
  const start = closestNode(from)
  const goal = closestNode(to)
  if (start < 0 || goal < 0) return []
  const parent = new Int32Array(nodes.length).fill(-1)
  parent[start] = start
  const queue = [start]
  for (let i = 0; i < queue.length && parent[goal] === -1; i++) {
    const current = queue[i]!
    for (const next of neighbors(current)) {
      if (parent[next] !== -1) continue
      parent[next] = current
      queue.push(next)
    }
  }
  if (parent[goal]! < 0) return []
  const result = [to]
  for (let node = goal; node !== start; node = parent[node]!) result.push(nodes[node]!)
  result.push(nodes[start]!)
  return result.reverse()
}

/**
 * Path smoothing (string-pulling): drops waypoints that can be skipped with
 * a clear line of walk, so creatures follow natural diagonals instead of
 * zig-zagging the grid — and stop catching on grid corners.
 */
export function smoothRoute(from: GroundPoint, route: GroundPoint[]): GroundPoint[] {
  const smoothed: GroundPoint[] = []
  let anchor = from
  let next = 0
  while (next < route.length) {
    let far = route.length - 1
    while (far >= next && !canWalk(anchor, route[far]!)) far--
    if (far < next) return smoothed
    anchor = route[far]!
    smoothed.push(anchor)
    next = far + 1
  }
  return smoothed
}
