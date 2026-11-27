import { describe, expect, it } from 'vitest'
import { CreatureAI, difficulty } from '../../src/creatures/CreatureAI'
import { canWalk, routeTo } from '../../src/creatures/Navigation'
import { monsterPlacements } from '../../src/world/Monsters'
import { spawn } from '../../src/world/Level'

describe('pursuit', () => {
  it('walks toward the player and respects the encounter stopping distance', () => {
    const creature = new CreatureAI()
    const before = Math.hypot(creature.pose.x - spawn.x, creature.pose.z - spawn.z)
    creature.update(1 / 60, spawn)
    expect(creature.pose.walking).toBe(true)
    expect(creature.pose.distance).toBeGreaterThan(0)
    for (let frame = 0; frame < 400; frame++) creature.update(1 / 60, spawn)
    const after = Math.hypot(creature.pose.x - spawn.x, creature.pose.z - spawn.z)
    expect(after).toBeLessThan(before)
    expect(after).toBeCloseTo(difficulty.brute.gap, 2)
    expect(creature.pose.walking).toBe(false)
  })

  it('routes around the corridor corner without crossing a wall', () => {
    const from = { x: 0, z: -6 }
    const to = { x: 5, z: -10 }
    expect(canWalk(from, to)).toBe(false)
    const route = routeTo(from, to)
    expect(route.length).toBeGreaterThan(2)
    expect(route.at(-1)).toEqual(to)
    expect(route.every((point, i) => canWalk(route[i - 1] ?? from, point))).toBe(true)
  })

  it('switches to a harder forest encounter and keeps one active pose', () => {
    const creature = new CreatureAI()
    creature.update(1 / 60, { x: 12, z: -10 })
    const active = monsterPlacements[creature.pose.index]!
    expect(active.kind).toBe('crawler')
    expect(difficulty[active.kind].speed).toBeGreaterThan(difficulty.brute.speed)
    expect(difficulty.stalker.gap).toBeLessThan(difficulty[active.kind].gap)
  })
})
