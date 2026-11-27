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

export const buildingWalls: readonly Block[] = [
  ...tiles.flatMap((tile) => directions
    .filter((dir) => !tileKeys.has(`${tile.x + dir.x},${tile.z + dir.z}`)
      && !(tile.x * tileSize + tileSize / 2 === forestBounds.west && tile.z === -5 && dir.x === 1))
    .map(({ x, z }) => block(
      tile.x * tileSize + x * (tileSize / 2 + thickness / 2),
      tile.z * tileSize + z * (tileSize / 2 + thickness / 2),
      x === 0 ? tileSize + 2 * thickness : thickness,
      z === 0 ? tileSize + 2 * thickness : thickness,
      ceilingHeight,
    ))),
  block(-2.6, 1.4, 1.15, 2.1, 2.35),
  controlPanelBlock,
]

export const doorJambs = [-11.08, -8.92].map((z) => block(forestBounds.west, z, 0.34, 0.16, 2.5))
export const doorHeader = block(forestBounds.west, -10, 0.34, 2.32, ceilingHeight, 2.5)
export const postBlocks = trailPosts.map(({ x, z }) => block(x, z, 0.13, 0.13, 1.06))
export const rockBlocks = forestRocks.map(({ x, z, width, depth, height }) => block(x, z, width, depth, height))
const trunkBlocks = trees.map(({ x, z, radius, height }) => block(x, z, radius * 1.32, radius * 1.32, height * 0.88))
const { west, east, north, south } = forestBounds
const boundary = [
  block(east + 0.25, (north + south) / 2, 0.5, south - north + 1, 3),
  block(west - 0.25, (north - 11) / 2, 0.5, -11 - north, 3),
  block(west - 0.25, (-9 + south) / 2, 0.5, south + 9, 3),
  ...[north - 0.25, south + 0.25].map((z) => block((west + east) / 2, z, east - west + 1, 0.5, 3)),
]

export const ceilings = floors.map(({ x, z, size }) => block(x, z, size, size, ceilingHeight + 0.14, ceilingHeight))
export const occluders = [...buildingWalls, ...doorJambs, doorHeader, ...postBlocks, ...rockBlocks, ...trunkBlocks, ...ceilings]
export const walls = [...buildingWalls, ...doorJambs, ...postBlocks, ...rockBlocks, ...trunkBlocks, ...boundary]
export const depthBlocks = [...occluders, ...floors.map(({ x, z, size }) => block(x, z, size, size, 0, -0.12)),
  block((west + east) / 2, (north + south) / 2, east - west, south - north, 0, -0.12)]
