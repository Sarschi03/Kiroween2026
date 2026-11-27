import { beforeAll, describe, expect, it } from 'vitest'
import { sampleSurfaces, surfaceInset } from '../../src/rendering/SurfaceSamples'
import type { SurfaceSample } from '../../src/rendering/SurfaceSamples'

let samples: SurfaceSample[]
let floor: SurfaceSample[]
beforeAll(() => {
  samples = sampleSurfaces()
  floor = samples.filter(({ x, y, z }) => y === surfaceInset && Math.abs(x) < 1 && z > 1 && z < 3)
})

describe('scan point distribution', () => {
  it('repeats the same point positions and surface normals for the same seed', () => {
    const repeated = sampleSurfaces()
    expect(repeated).toHaveLength(samples.length)
    for (let i = 0; i < samples.length; i += 997) expect(repeated[i]).toEqual(samples[i])
    expect(sampleSurfaces(702)[0]).not.toEqual(samples[0])
  })

  it('produces clusters and gaps on flat geometry without lifting points off the surface', () => {
    const cells = new Uint16Array(100)
    for (const { x, z, normal } of floor) {
      const column = Math.floor((x + 1) * 5)
      const row = Math.floor((z - 1) * 5)
      const index = row * 10 + column
      cells[index] = cells[index]! + 1
      if (normal.y !== 1 || normal.x !== 0 || normal.z !== 0) throw new Error('Wrong floor normal')
    }
    expect(floor.length).toBeGreaterThan(250)
    expect(Math.max(...cells)).toBeGreaterThan(2 * floor.length / cells.length)
    expect(Math.min(...cells)).toBeLessThan(floor.length / cells.length / 3)

    // The old jittered lattice enforced a minimum gap larger than 2 cm on these floor tiles.
    const closeNeighbor = floor.some((a, i) => floor.slice(0, i).some((b) => Math.hypot(a.x - b.x, a.z - b.z) < 0.02))
    expect(closeNeighbor).toBe(true)
  })

  it('gives sampled geometry unit-length normals for incidence calculations', () => {
    for (let i = 0; i < samples.length; i += 151) {
      const { x, y, z } = samples[i]!.normal
      expect(Math.hypot(x, y, z)).toBeCloseTo(1)
    }
  })
})
