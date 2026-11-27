import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { moveWithCollision, segmentBlocked } from '../../src/player/Collision'
import { spawn, walls } from '../../src/world/Level'

describe('facility geometry', () => {
  it('blocks large movement across a wall', () => {
    fc.assert(fc.property(fc.integer({ min: 8, max: 32 }), (distance) => {
      const end = moveWithCollision(spawn, { x: distance, z: 0 }, 0.27, walls)
      expect(end.x).toBeGreaterThan(3)
      expect(end.x).toBeLessThanOrEqual(4.73)
    }))
  })

  it('connects the room to the corridor and allows the turn', () => {
    const corridor = moveWithCollision(spawn, { x: 0, z: -13.5 }, 0.27, walls)
    expect(corridor.z).toBeCloseTo(-10)
    const farEnd = moveWithCollision(corridor, { x: 6, z: 0 }, 0.27, walls)
    expect(farEnd.x).toBeCloseTo(6)
  })

  it('blocks sound past the bend but allows a return down the open corridor', () => {
    expect(segmentBlocked(spawn, { x: 0, y: 1.6, z: -10 }, walls)).toBe(false)
    expect(segmentBlocked(spawn, { x: 4, y: 1.6, z: -10 }, walls)).toBe(true)
  })
})
