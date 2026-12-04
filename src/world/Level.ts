import { forestBounds, forestRocks, trailPosts, trees } from './Forest'

export type GroundPoint = Readonly<{ x: number; z: number }>
export type Point = GroundPoint & Readonly<{ y: number }>
export type Block = Readonly<{ min: Point; max: Point }>

const tileSize = 2
export const ceilingHeight = 3
const thickness = 0.16
const tiles: GroundPoint[] = []

for (let z = 0; z <= 2; z++) {
  for (let x = -2; x <= 2; x++) tiles.push({ x, z })
}
for (let z = -1; z >= -5; z--) tiles.push({ x: 0, z })
for (let x = 1; x <= 3; x++) tiles.push({ x, z: -5 })

// Branches preserve the training room and its original corridor/turn.
const wings = [
  { minX: -5, maxX: 2, minZ: -13, maxZ: -12 }, // specimen archive and loading bay
  { minX: -3, maxX: -3, minZ: -11, maxZ: -11 },
  { minX: 1, maxX: 1, minZ: -11, maxZ: -11 },
  { minX: -5, maxX: -5, minZ: -9, maxZ: -6 }, // west maintenance passage
  { minX: -5, maxX: -2, minZ: -5, maxZ: -2 }, // west laboratories
  { minX: -4, maxX: -2, minZ: -10, maxZ: -7 }, // machinery hall
  { minX: 1, maxX: 3, minZ: -10, maxZ: -8 }, // northern research rooms
  { minX: 2, maxX: 3, minZ: -4, maxZ: -2 }, // eastern service rooms
  { minX: 0, maxX: 0, minZ: -10, maxZ: -6 }, // northern spine
  { minX: -1, maxX: -1, minZ: -3, maxZ: -3 },
  { minX: -1, maxX: -1, minZ: -8, maxZ: -8 },
]
for (const wing of wings) {
  for (let z = wing.minZ; z <= wing.maxZ; z++) {
    for (let x = wing.minX; x <= wing.maxX; x++) tiles.push({ x, z })
  }
}
export const exteriorDoors = [-18, -10, -4].map((z) => ({ x: forestBounds.west, z }))

export const spawn: Point = { x: 0, y: 1.6, z: 3.5 }
export const floors = tiles.map(({ x, z }) => ({
  x: x * tileSize, z: z * tileSize, size: tileSize,
}))

const tileKeys = new Set(tiles.map(({ x, z }) => `${x},${z}`))
const directions = [{ x: 1, z: 0 }, { x: -1, z: 0 }, { x: 0, z: 1 }, { x: 0, z: -1 }]

function block(x: number, z: number, width: number, depth: number, top: number, bottom = 0): Block {
  return {
    min: { x: x - width / 2, y: bottom, z: z - depth / 2 },
    max: { x: x + width / 2, y: top, z: z + depth / 2 },
  }
}

export const controlPanelBlock = block(2.65, 2.25, 1.2, 1.35, 1.4)

function exposedWall(tile: GroundPoint, direction: GroundPoint): Block {
  const { x, z } = direction
  const wall = block(
    tile.x * tileSize + x * (tileSize / 2 + thickness / 2),
    tile.z * tileSize + z * (tileSize / 2 + thickness / 2),
    x === 0 ? tileSize + 2 * thickness : thickness,
    z === 0 ? tileSize + 2 * thickness : thickness,
    ceilingHeight,
  )
  // At an inside corner, overlap must not protrude into the adjoining passage.
  const axis = x === 0 ? 'x' : 'z'
  const diagonal = (sign: number) => tileKeys.has(
    `${tile.x + x + (axis === 'x' ? sign : 0)},${tile.z + z + (axis === 'z' ? sign : 0)}`)
  return {
    min: { ...wall.min, [axis]: diagonal(-1) ? tile[axis] * tileSize - tileSize / 2 : wall.min[axis] },
    max: { ...wall.max, [axis]: diagonal(1) ? tile[axis] * tileSize + tileSize / 2 : wall.max[axis] },
  }
}

export const buildingWalls: readonly Block[] = [
  ...tiles.flatMap((tile) => directions
    .filter((dir) => !tileKeys.has(`${tile.x + dir.x},${tile.z + dir.z}`)
      && !(dir.x === 1 && exteriorDoors.some((door) =>
        tile.x * tileSize + tileSize / 2 === door.x && tile.z * tileSize === door.z)))
    .map((direction) => exposedWall(tile, direction))),
  block(-2.6, 1.4, 1.15, 2.1, 2.35),
  controlPanelBlock,
  block(-1.6, -26.4, 3.8, 0.7, 0.6), // specimen conveyor bed
  block(-9.8, -24.8, 0.9, 2.8, 2.4),
  block(-6.5, -26.4, 2.2, 0.7, 1.15),
  block(3.9, -24.8, 0.8, 2.6, 2.1),
  block(-10.2, -8.7, 0.65, 1.8, 1.2),
]

export const doorJambs = exteriorDoors.flatMap((door) => [
  ...[-1.08, 1.08].map((offset) => block(door.x, door.z + offset, 0.34, 0.16, 2.5)),
  ...(door.z === -10 ? [] : [block(door.x, door.z, 0.34, 2.32, ceilingHeight, 2.5)]),
])
export const doorHeader = block(forestBounds.west, -10, 0.34, 2.32, ceilingHeight, 2.5)
export const postBlocks = trailPosts.map(({ x, z }) => block(x, z, 0.13, 0.13, 1.06))
export const rockBlocks = forestRocks.map(({ x, z, width, depth, height }) => block(x, z, width, depth, height))
const trunkBlocks = trees.map(({ x, z, radius, height }) => block(x, z, radius * 1.32, radius * 1.32, height * 0.88))
const { west, east, north, south } = forestBounds
const westBoundaryEdges = [north, ...exteriorDoors.flatMap(({ z }) => [z - 1, z + 1]), south]
const boundary = [
  block(east + 0.25, (north + south) / 2, 0.5, south - north + 1, 3),
  ...westBoundaryEdges
    .filter((_, index) => index % 2 === 0)
    .map((start, index) => {
      const end = westBoundaryEdges[index * 2 + 1]!
      return block(west - 0.25, (start + end) / 2, 0.5, end - start, 3)
    }),
  ...[north - 0.25, south + 0.25].map((z) => block((west + east) / 2, z, east - west + 1, 0.5, 3)),
]

export const ceilings = floors.map(({ x, z, size }) => block(x, z, size, size, ceilingHeight + 0.14, ceilingHeight))
export const occluders = [...buildingWalls, ...doorJambs, doorHeader, ...postBlocks, ...rockBlocks, ...trunkBlocks, ...ceilings]
// Header returns belong to the door frame but sit above the player's collision height.
export const walls = [...buildingWalls, ...doorJambs.filter(({ min }) => min.y === 0), ...postBlocks, ...rockBlocks, ...trunkBlocks, ...boundary]
export const depthBlocks = [...occluders, ...floors.map(({ x, z, size }) => block(x, z, size, size, 0, -0.12)),
  block((west + east) / 2, (north + south) / 2, east - west, south - north, 0, -0.12)]
