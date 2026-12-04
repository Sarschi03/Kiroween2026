import { describe, expect, it } from 'vitest'
import { monsterPlacements } from '../../src/world/Monsters'
import { walls } from '../../src/world/Level'
import { createSoundEvent } from '../../src/audio/SoundEvent'
import { CreatureAI } from '../../src/creatures/CreatureAI'
import { MonsterClouds } from '../../src/rendering/MonsterClouds'
import { createMonsterGeometry } from '../../src/rendering/MonsterModels'

describe('monster point clouds', () => {
  it.each([
    { kind: 'brute', minHeight: 2.3, maxHeight: 2.6, minWidth: 1.7, maxWidth: 2.1 },
    { kind: 'crawler', minHeight: 0.95, maxHeight: 1.2, minWidth: 2.0, maxWidth: 2.6 },
    { kind: 'stalker', minHeight: 3.4, maxHeight: 3.8, minWidth: 1.0, maxWidth: 1.3 },
    { kind: 'spider', minHeight: 0.37, maxHeight: 0.52, minWidth: 1.15, maxWidth: 1.6 },
    { kind: 'maw', minHeight: 1.16, maxHeight: 1.36, minWidth: 0.75, maxWidth: 1.0 },
    { kind: 'wraith', minHeight: 2.5, maxHeight: 2.75, minWidth: 1.05, maxWidth: 1.4 },
    { kind: 'hopper', minHeight: 2.05, maxHeight: 2.32, minWidth: 0.8, maxWidth: 1.07 },
    { kind: 'shellback', minHeight: 1.2, maxHeight: 1.38, minWidth: 1.3, maxWidth: 1.55 },
  ] as const)('builds the $kind silhouette out of stable seeded points', (shape) => {
    const geometry = createMonsterGeometry(shape.kind, 2026)
    const repeated = createMonsterGeometry(shape.kind, 2026)
    try {
      const points = geometry.getAttribute('position')
      expect(points.count).toBeGreaterThan(2000)
      expect(geometry.getAttribute('grain').count).toBe(points.count)
      expect(repeated.getAttribute('position').array).toEqual(points.array)
      geometry.computeBoundingBox()
      const { min, max } = geometry.boundingBox!
      expect(min.y).toBeGreaterThanOrEqual(0)
      expect(max.y).toBeGreaterThan(shape.minHeight)
      expect(max.y).toBeLessThan(shape.maxHeight)
      expect(max.x - min.x).toBeGreaterThan(shape.minWidth)
      expect(max.x - min.x).toBeLessThan(shape.maxWidth)
    } finally {
      geometry.dispose()
      repeated.dispose()
    }
  })
})

it('places exactly five distinct hunters in clear space', () => {
  expect(monsterPlacements).toHaveLength(5)
  expect(new Set(monsterPlacements.map(({ kind }) => kind)).size).toBe(5)
  for (const { x, z } of monsterPlacements) {
    expect(walls.some(({ min, max }) => x > min.x && x < max.x && z > min.z && z < max.z)).toBe(false)
  }
})

it('keeps a moving creature visible while its next echo is travelling, then fades', () => {
  const clouds = new MonsterClouds()
  const pose = new CreatureAI(0).pose
  const origin = { x: pose.x + 0.9, y: 1.2, z: pose.z }
  const visible = (time: number) => {
    clouds.update(time, false, [pose])
    return clouds.points.children[0]!.visible
  }
  try {
    clouds.onPulse(createSoundEvent(origin, 1, 'manual', 0), [pose], 0)
    expect(visible(0.01)).toBe(false)
    expect(visible(0.3)).toBe(true)
    clouds.onPulse(createSoundEvent(origin, 0.6, 'microphone', 0.35), [pose], 0.35)
    expect(visible(0.36)).toBe(true)
    expect(visible(0.41)).toBe(true)
    expect(visible(3)).toBe(false)
  } finally {
    clouds.dispose()
  }
})

it('shows a strike telegraph between echoes and goes dark after recovery', () => {
  const clouds = new MonsterClouds()
  const pose = new CreatureAI(0).pose
  const cloud = clouds.points.children[0]!
  try {
    clouds.update(0, false, [pose])
    expect(cloud.visible).toBe(false)
    clouds.update(1, false, [{ ...pose, attack: 0.18 }])
    expect(cloud.visible).toBe(true)
    clouds.update(2, false, [pose])
    expect(cloud.visible).toBe(false)
  } finally {
    clouds.dispose()
  }
})
