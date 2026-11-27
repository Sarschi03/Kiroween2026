import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { createSoundEvent, maxRadius, minRadius, pulseExpired, pulseFade, pulseLight, pulseSpeed } from '../../src/audio/SoundEvent'

const origin = { x: 0, y: 1, z: 0 }

describe('sound invariants', () => {
  it('bounds strength and radius across finite and non-finite inputs', () => {
    fc.assert(fc.property(fc.double(), (strength) => {
      const event = createSoundEvent(origin, strength, 'manual', 0)
      expect(event.intensity).toBeGreaterThanOrEqual(0)
      expect(event.intensity).toBeLessThanOrEqual(1)
      expect(event.radius).toBeGreaterThanOrEqual(minRadius)
      expect(event.radius).toBeLessThanOrEqual(maxRadius)
    }), { examples: [[NaN], [Infinity], [-Infinity], [0], [1]] })
  })

  it('never reduces range as intensity increases', () => {
    const strengths = fc.double({ min: -10, max: 10, noNaN: true })
    fc.assert(fc.property(strengths, strengths, (a, b) => {
      const quiet = createSoundEvent(origin, Math.min(a, b), 'manual', 0)
      const loud = createSoundEvent(origin, Math.max(a, b), 'manual', 0)
      expect(loud.radius).toBeGreaterThanOrEqual(quiet.radius)
    }))
  })

  it('expires after the farthest return and leaves no illuminated points', () => {
    const fraction = fc.double({ min: 0, max: 1, noNaN: true })
    fc.assert(fc.property(fraction, fraction, fraction, (intensity, distance, extraTime) => {
      const event = createSoundEvent(origin, intensity, 'manual', 2)
      const deadline = event.timestamp + event.radius / pulseSpeed + pulseFade
      expect(pulseExpired(event, deadline - 0.001)).toBe(false)
      expect(pulseExpired(event, deadline + extraTime)).toBe(true)
      expect(pulseLight(event, event.radius * distance, deadline + extraTime)).toBe(0)
    }))
  })

  it('lights a surface after travel time and fades the return', () => {
    const event = createSoundEvent(origin, 1, 'manual', 0)
    expect(pulseLight(event, 9, 0.49)).toBe(0)
    expect(pulseLight(event, 9, 0.5)).toBeGreaterThan(pulseLight(event, 9, 1))
    expect(pulseLight(event, maxRadius + 1, 1)).toBe(0)
  })
})
