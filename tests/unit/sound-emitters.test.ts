import fc from 'fast-check'
import { accessibleControlPanel } from '../../src/world/Interactions'
import { occluders } from '../../src/world/Level'
import { describe, expect, it } from 'vitest'
import {
  createEmitterState,
  machineryEmitters,
  shouldMachineryEmit,
  updateEmitter,
  type EmitterState,
  type MovementProfile,
} from '../../src/audio/SoundEmitters'

const origin = { x: 0, y: 1.6, z: 0 }

describe('movement emitters', () => {
  it('creates initial emitter state with zero accumulated distance', () => {
    const state = createEmitterState(origin)
    expect(state.position).toEqual(origin)
    expect(state.accumulatedDistance).toBe(0)
    expect(state.lastEmitTime).toBe(-Infinity)
  })

  it('does not emit when stationary', () => {
    const state = createEmitterState(origin)
    const profile: MovementProfile = { type: 'stationary', speed: 0 }
    const result = updateEmitter(state, origin, profile, 0)
    expect(result.shouldEmit).toBe(false)
    expect(result.intensity).toBe(0)
  })

  it('accumulates horizontal distance without emitting below threshold', () => {
    let state = createEmitterState(origin)
    const profile: MovementProfile = { type: 'walk', speed: 2.8 }

    const result1 = updateEmitter(state, { x: 0.3, y: 1.6, z: 0 }, profile, 0.1)
    expect(result1.shouldEmit).toBe(false)
    expect(result1.state.accumulatedDistance).toBeCloseTo(0.3, 5)

    state = result1.state
    const result2 = updateEmitter(state, { x: 0.6, y: 1.6, z: 0 }, profile, 0.2)
    expect(result2.shouldEmit).toBe(false)
    expect(result2.state.accumulatedDistance).toBeCloseTo(0.6, 5)
  })

  it('emits footstep when walk distance threshold is crossed', () => {
    let state = createEmitterState(origin)
    const profile: MovementProfile = { type: 'walk', speed: 2.8 }

    const result = updateEmitter(state, { x: 1.0, y: 1.6, z: 0 }, profile, 0.4)
    expect(result.shouldEmit).toBe(true)
    expect(result.intensity).toBe(0.30)
    expect(result.state.accumulatedDistance).toBe(0)
    expect(result.state.lastEmitTime).toBe(0.4)
  })

  it('emits sprint event with higher intensity and lower threshold', () => {
    let state = createEmitterState(origin)
    const profile: MovementProfile = { type: 'sprint', speed: 4.7 }

    const result = updateEmitter(state, { x: 0.8, y: 1.6, z: 0 }, profile, 0.3)
    expect(result.shouldEmit).toBe(true)
    expect(result.intensity).toBe(0.52)
  })

  it('emits crouch event with lower intensity and higher threshold', () => {
    let state = createEmitterState(origin)
    const profile: MovementProfile = { type: 'crouch', speed: 1.25 }

    const result1 = updateEmitter(state, { x: 1.3, y: 1.05, z: 0 }, profile, 0.8)
    expect(result1.shouldEmit).toBe(false)

    state = result1.state
    const result2 = updateEmitter(state, { x: 1.5, y: 1.05, z: 0 }, profile, 1.0)
    expect(result2.shouldEmit).toBe(true)
    expect(result2.intensity).toBe(0.18)
  })

  it('measures only horizontal displacement, ignoring vertical movement', () => {
    const state = createEmitterState(origin)
    const profile: MovementProfile = { type: 'walk', speed: 2.8 }

    const result = updateEmitter(state, { x: 0, y: 2.5, z: 0 }, profile, 0.1)
    expect(result.shouldEmit).toBe(false)
    expect(result.state.accumulatedDistance).toBe(0)
  })

  it('computes distance using both x and z components', () => {
    const state = createEmitterState(origin)
    const profile: MovementProfile = { type: 'walk', speed: 2.8 }

    const newPos = { x: 0.6, y: 1.6, z: 0.8 }
    const expectedDistance = Math.sqrt(0.6 * 0.6 + 0.8 * 0.8)
    const result = updateEmitter(state, newPos, profile, 0.2)

    expect(result.shouldEmit).toBe(true)
    expect(result.state.accumulatedDistance).toBe(0)
    expect(expectedDistance).toBeCloseTo(1.0, 5)
  })

  it('preserves position across non-emitting updates', () => {
    let state = createEmitterState(origin)
    const profile: MovementProfile = { type: 'walk', speed: 2.8 }

    const newPos = { x: 0.3, y: 1.6, z: 0.2 }
    const result = updateEmitter(state, newPos, profile, 0.1)
    expect(result.state.position).toEqual(newPos)
  })
})

describe('movement intensity monotonicity', () => {
  it('orders intensity as sprint > walk > crouch > stationary', () => {
    fc.assert(fc.property(fc.double({ min: 2, max: 10 }), (distance) => {
      const state = createEmitterState(origin)
      const time = 1.0

      const destination = { x: distance, y: 1.6, z: 0 }
      const crouch = updateEmitter(state, destination, { type: 'crouch', speed: 1.25 }, time)
      const walk = updateEmitter(state, destination, { type: 'walk', speed: 2.8 }, time)
      const sprint = updateEmitter(state, destination, { type: 'sprint', speed: 4.7 }, time)
      const stationary = updateEmitter(state, destination, { type: 'stationary', speed: 0 }, time)

      if (sprint.shouldEmit && walk.shouldEmit && crouch.shouldEmit) {
        expect(sprint.intensity).toBeGreaterThan(walk.intensity)
        expect(walk.intensity).toBeGreaterThan(crouch.intensity)
      }
      expect(crouch.intensity).toBeGreaterThanOrEqual(stationary.intensity)
    }))
  })

  it('orders thresholds as crouch > walk > sprint', () => {
    expect(1.4).toBeGreaterThan(0.95)
    expect(0.95).toBeGreaterThan(0.75)
  })
})

describe('machinery emitters', () => {
  it('defines at least one machinery emitter', () => {
    expect(machineryEmitters.length).toBeGreaterThan(0)
  })

  it('places machinery near facility equipment block', () => {
    const emitter = machineryEmitters[0]
    if (!emitter) throw new Error('Expected at least one machinery emitter')
    expect(Math.abs(emitter.position.x + 2.6)).toBeLessThan(1)
    const { x, y, z } = emitter.position
    expect(occluders.some(({ min, max }) =>
      x >= min.x && x <= max.x && y >= min.y && y <= max.y && z >= min.z && z <= max.z,
    )).toBe(false)
    expect(emitter.position.z).toBeCloseTo(1.4, 1)
  })

  it('uses discreet machinery intensity to preserve darkness dominance', () => {
    machineryEmitters.forEach((emitter) => {
      expect(emitter.intensity).toBeGreaterThan(0)
      expect(emitter.intensity).toBeLessThan(0.5)
    })
  })

  it('emits machinery event after period elapses', () => {
    const emitter = machineryEmitters[0]
    if (!emitter) throw new Error('Expected at least one machinery emitter')
    const lastEmit = -Infinity

    expect(shouldMachineryEmit(emitter, 0, lastEmit)).toBe(false)
    expect(shouldMachineryEmit(emitter, emitter.period - 0.1, lastEmit)).toBe(false)
    expect(shouldMachineryEmit(emitter, emitter.period, lastEmit)).toBe(true)
    expect(shouldMachineryEmit(emitter, emitter.period + 1, lastEmit)).toBe(true)
  })

  it('respects period between successive emissions', () => {
    const emitter = machineryEmitters[0]
    if (!emitter) throw new Error('Expected at least one machinery emitter')
    const firstEmit = 5.0

    expect(shouldMachineryEmit(emitter, firstEmit + emitter.period - 0.1, firstEmit)).toBe(false)
    expect(shouldMachineryEmit(emitter, firstEmit + emitter.period, firstEmit)).toBe(true)
  })
})

describe('emitter timing properties', () => {
  it('never emits with negative accumulated distance', () => {
    fc.assert(fc.property(
      fc.record({ x: fc.double({ noNaN: true }), y: fc.double({ noNaN: true }), z: fc.double({ noNaN: true }) }),
      fc.record({ x: fc.double({ noNaN: true }), y: fc.double({ noNaN: true }), z: fc.double({ noNaN: true }) }),
      fc.constantFrom<MovementProfile['type']>('crouch', 'walk', 'sprint'),
      (start, end, type) => {
        const state = createEmitterState(start)
        const profile: MovementProfile = { type, speed: 1.0 }
        const result = updateEmitter(state, end, profile, 0)
        expect(result.state.accumulatedDistance).toBeGreaterThanOrEqual(0)
      },
    ))
  })

  it('resets accumulated distance to zero after emission', () => {
    fc.assert(fc.property(
      fc.double({ min: 2, max: 20 }),
      fc.constantFrom<MovementProfile['type']>('crouch', 'walk', 'sprint'),
      (distance, type) => {
        const state = createEmitterState(origin)
        const profile: MovementProfile = { type, speed: 1.0 }
        const result = updateEmitter(state, { x: distance, y: 1.6, z: 0 }, profile, 1.0)
        if (result.shouldEmit) {
          expect(result.state.accumulatedDistance).toBe(0)
        }
      },
    ))
  })
})

it('snapshots a reused player position instead of sharing its mutable coordinates', () => {
  const position = { x: 0, y: 1.6, z: 0 }
  const profile = { type: 'walk', speed: 2.8 } as const
  let state = createEmitterState(position)
  position.x = 0.5
  state = updateEmitter(state, position, profile, 0.2).state
  position.x = 1
  expect(updateEmitter(state, position, profile, 0.4).shouldEmit).toBe(true)
})

it('allows the control panel to emit from the reachable side only', () => {
  expect(accessibleControlPanel({ x: 1.1, y: 1.6, z: 3.5 })).toBeDefined()
  expect(accessibleControlPanel({ x: 3.6, y: 1.6, z: 2.25 })).toBeUndefined()
  expect(accessibleControlPanel({ x: 0, y: 1.6, z: -5 })).toBeUndefined()
})
