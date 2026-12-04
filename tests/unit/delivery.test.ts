import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { DeliveryObjective, cargoIntervalMin, cargoIntervalMax, logoDestination, logoPickup } from '../../src/world/DeliveryObjective'
import { EncounterDirector } from '../../src/creatures/EncounterDirector'
import { canWalk, routeTo } from '../../src/creatures/Navigation'

describe('Kiro delivery', () => {
  it('requires reachable pickup before delivery and completes exactly once', () => {
    const objective = new DeliveryObjective()
    expect(objective.interact(logoDestination, 0)).toBe(false)
    const wall = { min: { x: -1, y: 0, z: 1.8 }, max: { x: 1, y: 3, z: 2 } }
    expect(objective.interact({ x: 0, y: 1.6, z: 2.5 }, 0, [wall])).toBe(false)
    expect(objective.interact(logoPickup, 0)).toBe(true)
    expect(objective.status).toBe('carrying')
    expect(objective.interact(logoPickup, 1)).toBe(false)
    expect(objective.interact(logoDestination, 2)).toBe(true)
    expect(objective.status).toBe('delivered')
    expect(objective.interact(logoDestination, 3)).toBe(false)
    expect(objective.update(logoDestination, 100)).toBeUndefined()
  })

  it('emits from the moving carrier on a bounded cadence without catch-up bursts', () => {
    const objective = new DeliveryObjective(() => 0.5)
    expect(objective.update(logoPickup, 99)).toBeUndefined()
    objective.interact(logoPickup, 100)
    expect(objective.update(logoPickup, 104.9)).toBeUndefined()
    const player = { x: 20, y: 1.6, z: -6 }
    const event = objective.update(player, 105)!
    expect(event).toMatchObject({ position: player, source: 'cargo', intensity: 0.8, timestamp: 105 })
    expect(event.position).not.toBe(player)
    expect(objective.update(player, 105)).toBeUndefined()
    expect(objective.update(player, 105 + (cargoIntervalMin + cargoIntervalMax) / 2)).toBeDefined()
    expect(objective.update(player, 500)).toBeDefined()
    expect(objective.update(player, 500)).toBeUndefined()
  })

  it('varies delays within bounds and records actual emission times', () => {
    const values = [0, 0.9, 0.2]
    const objective = new DeliveryObjective(() => values.shift()!)
    objective.interact(logoPickup, 0)
    const intervals: number[] = []
    for (let i = 0; i < 3; i++) {
      const now = objective.nextSignal
      expect(objective.update(logoPickup, now - 0.01)).toBeUndefined()
      expect(objective.update(logoPickup, now)).toBeDefined()
      expect(objective.lastSignal).toBe(now)
      const delay = objective.nextSignal - now
      expect(delay).toBeGreaterThanOrEqual(cargoIntervalMin)
      expect(delay).toBeLessThanOrEqual(cargoIntervalMax)
      intervals.push(delay)
    }
    expect(new Set(intervals).size).toBe(3)
  })

  it('routes cargo broadcasts to one nearby hunter through the shared sound interface', () => {
    const objective = new DeliveryObjective()
    objective.interact(logoPickup, 0)
    const director = new EncounterDirector()
    const event = objective.update({ x: -7.3, y: 1.6, z: -6 }, 5)!
    director.hear(event)
    expect(director.awareness).toBe('Sound investigated')
    expect(director.creatures.filter((creature) => creature.responding)).toHaveLength(1)
  })

  it('keeps machinery distractions separate from awareness of the carrier', () => {
    const director = new EncounterDirector()
    const position = { x: -7.3, y: 1.6, z: -6 }
    director.hear({ position, intensity: 0.8, radius: 11.4, timestamp: 0, source: 'machinery' })
    expect(director.creatures.filter((creature) => creature.responding)).toHaveLength(1)
    expect(director.awareness).toBe('Undetected')
    director.hear({ position, intensity: 0.8, radius: 11.4, timestamp: 0.6, source: 'cargo' })
    expect(director.awareness).toBe('Sound investigated')
  })

  it('keeps pickup and assigned dock on walkable, connected ground', () => {
    expect(canWalk(logoPickup, logoPickup)).toBe(true)
    expect(canWalk(logoDestination, logoDestination)).toBe(true)
    expect(routeTo(logoPickup, logoDestination).length).toBeGreaterThan(0)
  })

  it('never signals after delivery for arbitrary later simulation times', () => {
    fc.assert(fc.property(fc.double({ min: 2, max: 1e6, noNaN: true }), (now) => {
      const objective = new DeliveryObjective()
      objective.interact(logoPickup, 0)
      objective.interact(logoDestination, 1)
      expect(objective.update(logoDestination, now)).toBeUndefined()
    }))
  })
})
