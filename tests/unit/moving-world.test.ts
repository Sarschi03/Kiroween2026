import { afterEach, describe, expect, it } from 'vitest'
import { Points } from 'three'
import { createSoundEvent, type SoundEvent } from '../../src/audio/SoundEvent'
import { moveWithCollision, segmentBlocked } from '../../src/player/Collision'
import { exteriorDoors, floors, occluders, walls } from '../../src/world/Level'
import { entranceTrails } from '../../src/world/Forest'
import { MovingObjects } from '../../src/world/MovingObjects'

describe('expanded facility and moving machinery', () => {
  let machinery: MovingObjects | undefined
  afterEach(() => machinery?.dispose())
  const advance = (seconds: number) => {
    for (let i = 0; i < seconds * 60; i++) machinery!.update(1 / 60, 0)
  }

  it('adds unique tiles and three traversable exterior doors', () => {
    expect(floors.length).toBeGreaterThan(70)
    expect(new Set(floors.map(({ x, z }) => `${x},${z}`)).size).toBe(floors.length)
    for (const { z } of exteriorDoors) {
      const end = moveWithCollision({ x: 6, z }, { x: 3, z: 0 }, 0.27, walls)
      expect(end.x).toBeCloseTo(9)
      expect(segmentBlocked({ x: 6, y: 1.6, z }, { x: 9, y: 1.6, z }, occluders)).toBe(false)
    }
    for (const route of entranceTrails) {
      let position = { x: 6, z: route[0]!.z }
      for (const target of route) {
        position = moveWithCollision(position, { x: target.x - position.x, z: target.z - position.z }, 0.27, walls)
        expect(position.x).toBeCloseTo(target.x)
        expect(position.z).toBeCloseTo(target.z)
      }
    }
  })

  it('links the archive to both northern rooms and moves the carriage along its bed', () => {
    for (const x of [-6, 2]) {
      const end = moveWithCollision({ x, z: -20 }, { x: 0, z: -4 }, 0.27, walls)
      expect(end.z).toBeCloseTo(-24)
    }
    machinery = new MovingObjects(() => {})
    const carriage = machinery.group.getObjectByName('specimen-carriage')!
    const start = carriage.position.clone()
    advance(1)
    expect(Math.abs(carriage.position.x - start.x)).toBeGreaterThan(0.25)
    expect(carriage.position.y).toBe(start.y)
  })

  it('blocks a gate until a nearby loud sound opens it and restores it afterwards', () => {
    const sounds: SoundEvent[] = []
    machinery = new MovingObjects((event) => sounds.push(event))
    const cross = () => moveWithCollision({ x: -2, z: -6 }, { x: -2, z: 0 }, 0.27, walls).x
    expect(cross()).toBeGreaterThan(-3)
    machinery.hear(createSoundEvent({ x: -2, y: 1.6, z: -6 }, 0.6, 'manual', 0))
    advance(2)
    expect(cross()).toBeGreaterThan(-3)
    machinery.hear(createSoundEvent({ x: -2, y: 1.6, z: -6 }, 0.8, 'manual', 2))
    advance(2)
    expect(cross()).toBeCloseTo(-4)
    expect(sounds.length).toBeGreaterThan(0)
    expect(sounds.every((event) => event.source === 'machinery')).toBe(true)
    advance(10)
    expect(cross()).toBeGreaterThan(-3)
  })

  it('requires very loud nearby sound for the drawbridge and holds it while occupied', () => {
    machinery = new MovingObjects(() => {})
    const cross = () => moveWithCollision({ x: 0, z: -11 }, { x: 0, z: -4 }, 0.27, walls).z
    machinery.hear(createSoundEvent({ x: 0, y: 1.6, z: -11 }, 0.75, 'manual', 0))
    advance(3)
    expect(cross()).toBeGreaterThan(-12)
    machinery.hear(createSoundEvent({ x: 12, y: 1.6, z: -12 }, 1, 'manual', 3))
    advance(3)
    expect(cross()).toBeGreaterThan(-12)
    machinery.hear(createSoundEvent({ x: 0, y: 1.6, z: -11 }, 0.9, 'manual', 6))
    advance(3)
    expect(cross()).toBeCloseTo(-15)
    machinery.setListenerPosition({ x: 0, y: 1.6, z: -13 })
    advance(12)
    expect(cross()).toBeCloseTo(-15)
  })

  it('holds a gate open while a creature is crossing it', () => {
    machinery = new MovingObjects(() => {})
    const left = { x: -2, z: -6 }
    machinery.hear(createSoundEvent({ ...left, y: 1.6 }, 0.9, 'manual', 0))
    advance(2)
    machinery.setListenerPosition({ x: 0, y: 1.6, z: 0 }, [{ x: -3, z: -6 }])
    advance(10)
    expect(moveWithCollision(left, { x: -2, z: 0 }, 0.27, walls).x).toBeCloseTo(-4)
    machinery.setListenerPosition({ x: 0, y: 1.6, z: 0 })
    advance(2)
    expect(moveWithCollision(left, { x: -2, z: 0 }, 0.27, walls).x).toBeGreaterThan(-3)
  })

  it('cycles sliding doors, reveals current moving surfaces, and cleans up shared blockers', () => {
    const wallCount = walls.length
    const occluderCount = occluders.length
    machinery = new MovingObjects(() => {})
    const cross = () => moveWithCollision({ x: 6, z: -7 }, { x: 0, z: 2 }, 0.27, walls).z
    expect(cross()).toBeLessThan(-6)
    const cloud = machinery.group.children.find((child) => child instanceof Points) as Points
    machinery.emit(createSoundEvent({ x: 6, y: 1.6, z: -7 }, 0.92, 'manual', 0))
    expect(cloud.geometry.drawRange.count).toBeGreaterThan(0)
    const before = Array.from(cloud.geometry.getAttribute('position').array)
    advance(10)
    expect(cross()).toBeCloseTo(-5)
    expect(Array.from(cloud.geometry.getAttribute('position').array)).not.toEqual(before)
    machinery.dispose()
    machinery = undefined
    expect(walls.length).toBe(wallCount)
    expect(occluders.length).toBe(occluderCount)
  })
})
