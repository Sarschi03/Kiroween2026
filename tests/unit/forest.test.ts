import { describe, expect, it } from 'vitest'
import { moveWithCollision, segmentBlocked } from '../../src/player/Collision'
import { areaAt, forestBounds, trailRoutes, trees } from '../../src/world/Forest'
import { occluders, walls } from '../../src/world/Level'

describe('forest route', () => {
  it('connects the indoor corridor to both branches and back from the clearing', () => {
    const outside = moveWithCollision({ x: 6, z: -10 }, { x: 10, z: 0 }, 0.27, walls)
    expect(outside).toEqual({ x: expect.closeTo(16), z: -10 })
    expect(areaAt(outside)).toBe('Forest trail')

    for (const route of trailRoutes.slice(1)) {
      let position = outside
      for (const target of route.slice(1)) {
        position = moveWithCollision(position, { x: target.x - position.x, z: target.z - position.z }, 0.27, walls)
        expect(position.x).toBeCloseTo(target.x)
        expect(position.z).toBeCloseTo(target.z)
      }
      expect(areaAt(position)).toBe('Forest clearing')
    }

    const back = moveWithCollision(outside, { x: -10, z: 0 }, 0.27, walls)
    expect(areaAt(back)).toBe('Facility')

    const alongWall = moveWithCollision({ x: 0, z: -10.72 }, { x: 8, z: 0 }, 0.27, walls)
    expect(areaAt(alongWall)).toBe('Forest trail')
  })

  it('keeps players in the playable forest and stops scans at trunks', () => {
    const end = moveWithCollision({ x: 40, z: -10 }, { x: 6, z: 0 }, 0.27, walls)
    expect(end.x).toBeGreaterThan(40)
    expect(end.x).toBeLessThanOrEqual(forestBounds.east - 0.27)
    const tree = trees[0]!
    expect(segmentBlocked({ x: tree.x - 0.6, y: 1, z: tree.z }, { x: tree.x + 0.6, y: 1, z: tree.z }, occluders)).toBe(true)
  })
})
