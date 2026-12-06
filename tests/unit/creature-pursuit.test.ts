import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { createSoundEvent } from '../../src/audio/SoundEvent'
import { CreatureAI, difficulty, isTrainingArea, perceivedSound } from '../../src/creatures/CreatureAI'
import { creatureSpacing, EncounterDirector } from '../../src/creatures/EncounterDirector'
import { canWalk, invalidateNavigation, routeTo, smoothRoute } from '../../src/creatures/Navigation'
import { floors, spawn, walls } from '../../src/world/Level'

const point = { x: -7.3, y: 1.6, z: -6 }
const pulse = (timestamp: number, position = point, intensity = 0.92) =>
  createSoundEvent(position, intensity, 'manual', timestamp)
const advance = (creature: CreatureAI, seconds: number, player = { x: 300, z: 300 }) => {
  for (let frame = 0; frame < seconds * 60; frame++) creature.update(1 / 60, player)
}

describe('sound-driven encounters', () => {
  it('starts every hunter outside the opening and keeps quiet patrols in their own areas', () => {
    const director = new EncounterDirector()
    for (const creature of director.creatures) {
      expect(Math.hypot(creature.pose.x - spawn.x, creature.pose.z - spawn.z)).toBeGreaterThan(9)
      expect(canWalk(creature.pose, creature.pose)).toBe(true)
      if (creature.home.x < 7) {
        expect(floors.some(({ x, z, size }) => Math.abs(x - creature.home.x) <= size / 2 && Math.abs(z - creature.home.z) <= size / 2)).toBe(true)
      }
    }
    for (let frame = 0; frame < 60 * 45; frame++) {
      director.update(1 / 60)
      for (const creature of director.creatures) {
        expect(creature.responding).toBe(false)
        expect(isTrainingArea(creature.pose)).toBe(false)
        expect(Math.hypot(creature.pose.x - creature.home.x, creature.pose.z - creature.home.z)).toBeLessThan(10)
      }
    }
    expect(director.awareness).toBe('Undetected')
  })

  it('investigates one signal, escalates repeated loud signals, then searches and gives up', () => {
    const creature = new CreatureAI(0)
    expect(creature.hear(pulse(0))).toBe(true)
    expect(creature.state).toBe('investigate')
    advance(creature, 0.6)
    creature.hear(pulse(0.6))
    expect(creature.state).toBe('chase')
    advance(creature, 5)
    expect(creature.state).toBe('search')
    advance(creature, 25)
    expect(['idle', 'patrol']).toContain(creature.state)
    expect(Math.hypot(creature.pose.x - creature.home.x, creature.pose.z - creature.home.z)).toBeLessThan(10)
  })

  it('follows the remembered sound and makes identical decisions when the silent player goes elsewhere', () => {
    const left = new CreatureAI(0)
    const right = new CreatureAI(0)
    for (const creature of [left, right]) {
      creature.hear(pulse(0))
      advance(creature, 0.6)
      creature.hear(pulse(0.6))
    }
    for (let frame = 0; frame < 600; frame++) {
      left.update(1 / 60, { x: 30, z: -12 })
      right.update(1 / 60, { x: -8, z: -20 })
      expect(left.pose).toEqual(right.pose)
      expect(left.state).toBe(right.state)
    }
  })

  it('allows only one responding creature even when loud events reach several hunters', () => {
    const director = new EncounterDirector()
    const event = pulse(0, { x: 2, y: 1.6, z: -14 })
    for (let frame = 0; frame < 400; frame++) {
      if (frame % 36 === 0) director.hear({ ...event, timestamp: frame / 60 })
      director.update(1 / 60)
      expect(director.creatures.filter((creature) => creature.responding)).toHaveLength(1)
    }
  })

  it('keeps hunters separated during patrol and repeated pursuit', () => {
    const director = new EncounterDirector(42)
    const target = { x: 0, y: 1.6, z: -16 }
    let minimum = Infinity
    for (let frame = 0; frame < 60 * 40; frame++) {
      if (frame > 900 && frame % 45 === 0) director.hear(pulse(frame / 60, target))
      director.update(1 / 60, false, target)
      const creatures = director.creatures
      for (let i = 0; i < creatures.length; i++) {
        for (const other of creatures.slice(i + 1)) {
          const pose = creatures[i]!.pose
          minimum = Math.min(minimum, Math.hypot(pose.x - other.pose.x, pose.z - other.pose.z))
        }
      }
    }
    expect(minimum).toBeGreaterThanOrEqual(creatureSpacing)
  })

  it('allows a strike from just beyond the old reach while keeping longer distances safe', () => {
    const director = new EncounterDirector()
    const near = { x: -7, y: 1.6, z: -6 }
    const far = { x: -6.5, y: 1.6, z: -6 }
    director.hear(pulse(0, near))
    expect(director.update(1 / 60, false, far)).toBeUndefined()
    expect(director.creatures[0]!.pose.attack).toBe(0)
    const contacts = Array.from({ length: 60 }, () => director.update(1 / 60, false, near)).filter(Boolean)
    expect(contacts).toHaveLength(1)
  })

  it('allows an idle hunter to strike a silent player and uses one contact per swing', () => {
    const director = new EncounterDirector()
    expect(director.creatures[0]!.state).toBe('idle')
    const hits = Array.from({ length: 60 }, () => director.update(1 / 60, false, point)).filter(Boolean)
    expect(hits).toHaveLength(1)
    expect(director.awareness).toBe('Pursuit')
  })

  it('acquires a nearby visible player and follows their changing position', () => {
    const director = new EncounterDirector()
    const brute = director.creatures[0]!
    const start = { ...brute.pose }
    for (let frame = 0; frame < 180; frame++) {
      director.update(1 / 60, false, { x: -5.3, y: 1.6, z: -6 - frame / 180 })
    }
    expect(director.awareness).toBe('Pursuit')
    expect(Math.hypot(brute.pose.x - start.x, brute.pose.z - start.z)).toBeGreaterThan(1)
    expect(Math.hypot(brute.pose.x + 5.3, brute.pose.z + 7)).toBeLessThan(2)
  })

  it('hits a player crossing its body even when the wind-up has not finished', () => {
    const director = new EncounterDirector()
    director.update(1 / 60, false, { x: -7.3, y: 1.6, z: -6 })
    const hit = director.update(1 / 60, false, { x: -9.1, y: 1.6, z: -6 })
    expect(hit).toBe(director.creatures[0])
    expect(director.update(1 / 60, false, { x: -8.2, y: 1.6, z: -6 })).toBeUndefined()
  })

  it('keeps quiet players hidden through walls and forgets a lost visual target', () => {
    const director = new EncounterDirector()
    director.update(1 / 60, false, { x: -8.2, y: 1.6, z: -3.4 })
    expect(director.awareness).toBe('Pursuit')
    for (let i = 0; i < 600; i++) director.update(1 / 60, false, spawn)
    expect(director.awareness).not.toBe('Pursuit')
    const hidden = new EncounterDirector()
    hidden.update(1 / 60, false, { x: -8.2, y: 1.6, z: -1 })
    expect(hidden.awareness).toBe('Undetected')
  })

  it('lets an investigating hunter strike a nearby sound source before a full pursuit', () => {
    const director = new EncounterDirector()
    director.hear(pulse(0))
    expect(director.creatures[0]!.state).toBe('investigate')
    const hits = Array.from({ length: 60 }, () => director.update(1 / 60, false, point)).filter(Boolean)
    expect(hits).toHaveLength(1)
  })

  it.each([false, true])('telegraphs one strike and checks contact again after a dodge (%s)', (dodge) => {
    const director = new EncounterDirector()
    director.hear(pulse(0))
    for (let i = 0; i < 36; i++) director.update(1 / 60)
    director.hear(pulse(0.6))
    const brute = director.creatures[0]!
    expect(brute.state).toBe('chase')
    let hits = 0
    const origin = { ...brute.pose }
    for (let i = 0; i < 70; i++) {
      const player = dodge && i >= 8 ? spawn : point
      const hit = director.update(1 / 60, false, player)
      if (hit) {
        expect(brute.pose.attack).toBeGreaterThanOrEqual(0.44)
        hits++
      }
      if (i === 6) {
        expect(brute.pose.attack).toBeGreaterThan(0)
        expect(brute.pose.attack).toBeLessThan(0.44)
        expect(hits).toBe(0)
        expect(brute.pose.x).toBe(origin.x)
        expect(brute.pose.z).toBe(origin.z)
      }
    }
    expect(hits).toBe(dodge ? 0 : 1)
  })

  it('makes a single training pulse attract at most one distant investigation', () => {
    const director = new EncounterDirector()
    director.hear(pulse(0, spawn))
    expect(director.creatures.filter((creature) => creature.responding).length).toBeLessThanOrEqual(1)
    expect(director.creatures.some((creature) => creature.state === 'chase')).toBe(false)
  })

  it('never hears beyond the shared sound radius and quiet signals carry less far', () => {
    fc.assert(fc.property(
      fc.double({ min: 0, max: 1, noNaN: true }),
      fc.double({ min: 0.1, max: 100, noNaN: true }),
      (intensity, beyond) => {
        const event = pulse(0, point, intensity)
        expect(perceivedSound({ x: point.x + event.radius + beyond, z: point.z }, event)).toBe(0)
      },
    ))
    const footstep = createSoundEvent({ x: -8, y: 1.2, z: -6 }, 0.18, 'crouch', 0)
    const ear = { x: -4.5, z: -6 }
    expect(perceivedSound(ear, footstep)).toBe(0)
    expect(perceivedSound(ear, pulse(0, footstep.position))).toBeGreaterThan(0)
  })

  it('lets machinery distract an idle hunter without sustaining a chase', () => {
    const creature = new CreatureAI(0)
    const machine = createSoundEvent(point, 0.5, 'machinery', 0)
    expect(creature.hear(machine)).toBe(true)
    expect(creature.state).toBe('investigate')
    advance(creature, 0.6)
    creature.hear(pulse(0.6))
    advance(creature, 0.6)
    creature.hear(pulse(1.2))
    expect(creature.state).toBe('chase')
    expect(creature.hear({ ...machine, timestamp: 2 })).toBe(false)
    advance(creature, 5)
    expect(creature.state).toBe('search')
  })

  it('routes past the open space next to a rounded wall corner', () => {
    const wall = { min: { x: 90, y: 0, z: 90 }, max: { x: 92, y: 2, z: 92 } }
    walls.push(wall)
    invalidateNavigation()
    try {
      const start = { x: 89.81, z: 89.81 }
      expect(canWalk(start, { x: 89.5, z: 90.5 })).toBe(true)
      expect(canWalk(start, { x: 90, z: 90 })).toBe(false)
    } finally {
      walls.pop()
      invalidateNavigation()
    }
  })

  it('uses species speeds and follows collision-safe smoothed routes', () => {
    expect(difficulty.stalker.speed).toBeGreaterThan(difficulty.brute.speed)
    const from = { x: 0, z: -6 }
    const to = { x: 5, z: -10 }
    const route = smoothRoute(from, routeTo(from, to))
    expect(route.length).toBeGreaterThan(1)
    expect(route.at(-1)).toEqual(to)
    expect(route.every((position, i) => canWalk(route[i - 1] ?? from, position))).toBe(true)
  })
  it('walks between distinct posts without teleporting or entering the training room', () => {
    const creature = new CreatureAI(0, 1532)
    const start = { ...creature.pose }
    let previous = { ...creature.pose }
    let farthest = 0
    for (let frame = 0; frame < 60 * 120; frame++) {
      creature.update(1 / 60)
      const distance = Math.hypot(creature.pose.x - previous.x, creature.pose.z - previous.z)
      expect(distance).toBeLessThanOrEqual(creature.profile.speed / 60 + 0.0001)
      expect(canWalk(previous, creature.pose)).toBe(true)
      expect(isTrainingArea(creature.pose)).toBe(false)
      farthest = Math.max(farthest, Math.hypot(creature.pose.x - start.x, creature.pose.z - start.z))
      previous = { ...creature.pose }
    }
    expect(farthest).toBeGreaterThan(3)
  })

  it('varies the starting post between runs and reproduces the same seeded run', () => {
    const startingPosts = new Set<string>()
    for (let seed = 1; seed <= 20; seed++) {
      const creature = new CreatureAI(0, seed)
      startingPosts.add(creature.pose.x + ',' + creature.pose.z)
      expect(canWalk(creature.pose, creature.pose)).toBe(true)
    }
    expect(startingPosts.size).toBeGreaterThan(1)
    const a = new CreatureAI(0, 3521)
    const b = new CreatureAI(0, 3521)
    for (let frame = 0; frame < 60 * 45; frame++) {
      a.update(1 / 60)
      b.update(1 / 60)
      expect(a.pose).toEqual(b.pose)
    }
  })
})
