import { describe, expect, it } from 'vitest'
import { VoiceScan } from '../../src/audio/VoiceScan'
import { difficulty } from '../../src/creatures/CreatureAI'
import { DeliveryObjective, logoDestination, logoPickup } from '../../src/world/DeliveryObjective'
import { emergencyExit, Objectives } from '../../src/world/Objectives'

describe('emergency escape', () => {
  it('requires the core and completed power-up before the nearby exit grants victory', () => {
    const run = new Objectives()
    const core = new DeliveryObjective()
    run.update(30)
    expect(run.phase).toBe('discovery')
    run.inspectExit(emergencyExit)
    expect(run.phase).toBe('retrieval')
    expect(run.restorePower(core.status, 50)).toBe(false)
    core.interact(logoPickup, 50)
    expect(run.restorePower(core.status, 60)).toBe(false)
    core.interact(logoDestination, 100)
    expect(run.restorePower(core.status, 100)).toBe(true)
    run.update(114.9)
    run.inspectExit(emergencyExit)
    expect(run.phase).toBe('powering')
    run.update(115)
    expect(run.phase).toBe('escape')
    expect(run.inspectExit(logoDestination)).toBe(false)
    expect(run.inspectExit(emergencyExit)).toBe(true)
    expect(run.phase).toBe('victory')
    const restarted = new Objectives()
    expect(restarted.phase).toBe('awakening')
    expect(restarted.health).toBe(100)
    expect(restarted.hits).toBe(0)
    expect(new DeliveryObjective().status).toBe('waiting')
  })

  it('protects the opening, spaces contact hits, and prevents escape after death', () => {
    const run = new Objectives()
    expect(run.takeHit(difficulty.brute.damage, 29)).toBe(false)
    expect(run.takeHit(difficulty.spider.damage, 30)).toBe(true)
    expect(run.health).toBe(92)
    expect(run.takeHit(difficulty.brute.damage, 31)).toBe(false)
    expect(run.takeHit(difficulty.brute.damage, 32)).toBe(true)
    expect(run.health).toBe(66)
    for (const time of [34, 36, 38]) run.takeHit(difficulty.brute.damage, time)
    expect(run.phase).toBe('dead')
    expect(run.health).toBe(0)
    run.inspectExit(emergencyExit)
    expect(run.phase).toBe('dead')
    expect(Math.max(...Object.values(difficulty).map(({ speed }) => speed * 1.12))).toBeLessThan(2.8)
  })
})

describe('voice reveal', () => {
  it('holds a scan through speech gaps, then clears without releasing a pulse', () => {
    const scan = new VoiceScan()
    expect(scan.update(0.6, 0).held).toBe(0)
    expect(scan.update(0.6, 0.2).held).toBe(0.6)
    expect(scan.update(0, 0.3).held).toBeGreaterThan(0)
    expect(scan.update(0.7, 0.35).held).toBe(0.7)
    expect(scan.update(0, 0.6)).toEqual({ held: 0, pulse: 0 })
  })

  it('releases exactly one pulse for a brief sound', () => {
    const scan = new VoiceScan()
    expect(scan.update(0.8, 0).pulse).toBe(0)
    expect(scan.update(0.4, 0.05).held).toBe(0)
    expect(scan.update(0, 0.25)).toEqual({ held: 0, pulse: 0.8 })
    expect(scan.update(0, 0.35)).toEqual({ held: 0, pulse: 0 })
  })
})
