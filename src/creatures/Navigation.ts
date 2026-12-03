import { segmentBlocked } from '../player/Collision'
import { walls } from '../world/Level'
import type { GroundPoint } from '../world/Level'

export const monsterRadius = 0.24

const point = ({ x, z }: GroundPoint) => ({ x, y: 0.5, z })

/** Clearance = walls expanded by the creature radius. Rebuilt on invalidation. */
let clearance = buildClearance()

function buildClearance() {
  return walls.map(({ min, max }) => ({
    min: { x: min.x - monsterRadius, y: 0, z: min.z - monsterRadius },
    max: { x: max.x + monsterRadius, y: 1, z: max.z + monsterRadius },
  }))
}

export function canWalk(from: GroundPoint, to: GroundPoint) {
  return !segmentBlocked(point(from), point(to), clearance)
}

/**
 * Drop the clearance snapshot and the route graph. Call whenever the live
 * `walls` array changes (moving doors and gates toggle their blocks).
 * The graph is rebuilt lazily on the next routeTo call.
 */
export function invalidateNavigation() {
  clearance = buildClearance()
  links = undefined
}

// ── Grid graph ─────────────────────────────────────────────────────────────
const step = 0.5
// Covers the expanded west wing (to x = -11), the whole facility and forest.
const minX = -12
const minZ = -26
const width = 116
const height = 66
const nodes = Array.from({ length: width * height }, (_, i) => ({
  x: minX + (i % width) * step,
  z: minZ + Math.floor(i / width) * step,
}))
let links: number[][] | undefined

function buildLinks() {
  const open = nodes.map((node) => canWalk(node, node))
  return nodes.map((node, i) => {
    if (!open[i]) return []
    const x = i % width
    const z = Math.floor(i / width)
    const adjacent = []
    if (x > 0) adjacent.push(i - 1)
    if (x < width - 1) adjacent.push(i + 1)
    if (z > 0) adjacent.push(i - width)
    if (z < height - 1) adjacent.push(i + width)
    return adjacent.filter((next) => open[next] && canWalk(node, nodes[next]!))
  })
}

function closestNode(position: GroundPoint, graph: number[][]): number {
  const x = Math.round((position.x - minX) / step)
  const z = Math.round((position.z - minZ) / step)
  let best = -1
  let distance = Infinity
  for (let dx = -3; dx <= 3; dx++) {
    for (let dz = -3; dz <= 3; dz++) {
      if (x + dx < 0 || x + dx >= width || z + dz < 0 || z + dz >= height) continue
      const i = (z + dz) * width + x + dx
      if (!graph[i]?.length) continue
      const node = nodes[i]!
      const d = Math.hypot(position.x - node.x, position.z - node.z)
      if (d < distance && canWalk(position, node)) {
        best = i
        distance = d
      }
    }
  }
  return best
}

export function routeTo(from: GroundPoint, to: GroundPoint): GroundPoint[] {
  const graph = (links ??= buildLinks())
  const start = closestNode(from, graph)
  const goal = closestNode(to, graph)
  if (start < 0 || goal < 0) return []
  const parent = new Int32Array(nodes.length).fill(-1)
  parent[start] = start
  const queue = [start]
  for (let i = 0; i < queue.length && parent[goal] === -1; i++) {
    const current = queue[i]!
    for (const next of graph[current]!) {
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
  if (route.length < 3) return route
  const smoothed: GroundPoint[] = [route[0]!]
  let anchor = from
  let i = 0
  while (i < route.length - 1) {
    // Find the farthest waypoint reachable in a straight walkable line.
    let far = i
    for (let j = route.length - 1; j > i; j--) {
      if (canWalk(anchor, route[j]!)) {
        far = j
        break
      }
    }
    if (far === i) {
      // Can't skip even the next one — commit it as the new anchor.
      anchor = route[i]!
      smoothed.push(route[i]!)
      i++
    } else {
      anchor = route[far]!
      smoothed.push(route[far]!)
      i = far + 1
    }
  }
  return smoothed
}
