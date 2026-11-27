import { segmentBlocked } from '../player/Collision'
import { walls } from '../world/Level'
import type { GroundPoint } from '../world/Level'

export const monsterRadius = 0.24
const clearance = walls.map(({ min, max }) => ({
  min: { x: min.x - monsterRadius, y: 0, z: min.z - monsterRadius },
  max: { x: max.x + monsterRadius, y: 1, z: max.z + monsterRadius },
}))
const point = ({ x, z }: GroundPoint) => ({ x, y: 0.5, z })

export function canWalk(from: GroundPoint, to: GroundPoint) {
  return !segmentBlocked(point(from), point(to), clearance)
}

const step = 0.5
const minX = -5
const minZ = -26
const width = 97
const height = 65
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
