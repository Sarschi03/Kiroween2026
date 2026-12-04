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
    const placement = monsterPlacements.find(({ kind }) => kind === shape.kind)!
    const geometry = createMonsterGeometry(placement.kind, placement.seed)
    const repeated = createMonsterGeometry(placement.kind, placement.seed)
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

it('keeps one spider pack in the forest and lone hunters inside the facility', () => {
  const spiders = monsterPlacements.filter(({ kind }) => kind === 'spider')
  const packs = new Set(spiders.map(({ pack }) => pack).filter(Boolean))
  expect(packs.size).toBe(1)
  const members = spiders.filter((spider) => spider.pack === 'north-trail')
  expect(members).toHaveLength(4)
  const leader = members[0]!
  for (const member of members) {
    expect(Math.hypot(member.x - leader.x, member.z - leader.z)).toBeLessThan(2.2)
    expect(walls.some(({ min, max }) => member.x >= min.x && member.x <= max.x && member.z >= min.z && member.z <= max.z)).toBe(false)
  }

  // Interior hunters spawn in walkable space, clear of wall blocks.
  for (const index of [0, 1, 2, 3, 4, 5]) {
    const placement = monsterPlacements[index]!
    expect(walls.some(({ min, max }) =>
      placement.x > min.x && placement.x < max.x && placement.z > min.z && placement.z < max.z,
    )).toBe(false)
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
