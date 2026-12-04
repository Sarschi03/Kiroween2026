import { BufferAttribute, BufferGeometry, CustomBlending, DynamicDrawUsage, Group, OneFactor, OneMinusSrcColorFactor, Points, ShaderMaterial, Vector3, ZeroFactor } from 'three'
import { pulseFade, pulseSpeed } from '../audio/SoundEvent'
import type { SoundEvent } from '../audio/SoundEvent'
import { segmentBlocked } from '../player/Collision'
import { seededRandom } from '../world/Forest'
import { occluders } from '../world/Level'
import { pulseStyle } from './PulseStyle'
import { sampleSurfaces } from './SurfaceSamples'
import vertexShader from './shaders/echo.vert.glsl?raw'
import fragmentShader from './shaders/echo.frag.glsl?raw'

const cellSize = 4
const maxActivePulses = 7
const maxArrivalDelay = 0.038
const maxDecay = 1.48

function prepareLevelCloud() {
  const samples = sampleSurfaces()
  const cells = new Map<string, number[]>()
  const positions = new Float32Array(samples.length * 3)
  const normals = new Float32Array(samples.length * 3)
  const variation = new Float32Array(samples.length * 4)
  const toneAndSeed = new Float32Array(samples.length * 2)
  const random = seededRandom(20941)

  samples.forEach(({ x, y, z, normal, tone }, index) => {
    const vertex = index * 3
    positions[vertex] = x
    positions[vertex + 1] = y
    positions[vertex + 2] = z
    normals[vertex] = normal.x
    normals[vertex + 1] = normal.y
    normals[vertex + 2] = normal.z
    const strong = random() ** 4
    const decay = random() < 0.07
      ? 1.14 + (maxDecay - 1.14) * random()
      : 0.63 + 0.47 * random()
    const sizeRoll = random()
    const size = sizeRoll < 0.9
      ? 0.53 + 0.47 * (sizeRoll / 0.9) + 0.28 * strong
      : 1.5 + 0.4 * ((sizeRoll - 0.9) / 0.1) + 0.18 * strong
    variation.set([
      size,
      0.48 + 0.70 * strong + 0.28 * random(),
      0.57 + 0.43 * random(),
      decay,
    ], index * 4)
    toneAndSeed.set([tone, random()], index * 2)

    const key = `${Math.floor(x / cellSize)},${Math.floor(z / cellSize)}`
    const cell = cells.get(key)
    if (cell) cell.push(index)
    else cells.set(key, [index])
  })

  return { samples, cells, positions, normals, variation, toneAndSeed }
}

let levelCloud: ReturnType<typeof prepareLevelCloud> | undefined

export class ParticleSystem {
  private readonly cloud = (levelCloud ??= prepareLevelCloud())
  readonly points = new Group()
  private readonly scans: ReturnType<ParticleSystem['createScan']>[] = []

  constructor() {
    const { samples, positions, normals, variation, toneAndSeed } = this.cloud
    // Share immutable vertex data across pulses. Only the visible index list changes on emission.
    const attributes = {
      position: new BufferAttribute(positions, 3),
      normal: new BufferAttribute(normals, 3),
      variation: new BufferAttribute(variation, 4),
      toneAndSeed: new BufferAttribute(toneAndSeed, 2),
    }
    const IndexArray = samples.length <= 65536 ? Uint16Array : Uint32Array
    for (let i = 0; i <= maxActivePulses; i++) {
      const scan = this.createScan(new IndexArray(samples.length), attributes)
      this.scans.push(scan)
      this.points.add(scan.cloud)
    }
  }

  private createScan(indices: Uint16Array | Uint32Array, attributes: Record<string, BufferAttribute>) {
    const geometry = new BufferGeometry()
    const index = new BufferAttribute(indices, 1).setUsage(DynamicDrawUsage)
    geometry.setIndex(index)
    geometry.setDrawRange(0, 0)
    for (const [name, attribute] of Object.entries(attributes)) geometry.setAttribute(name, attribute)

    const uniforms = {
      pixelRatio: { value: 1 },
      origin: { value: new Vector3() },
      elapsed: { value: 0 },
      held: { value: 0 },
      strength: { value: 0 },
      radius: { value: 1 },
      speed: { value: pulseSpeed },
      fade: { value: pulseFade },
      edgeWidth: { value: 0.09 },
      cyanBias: { value: 0.64 },
      arrivalDelay: { value: maxArrivalDelay },
    }
    const material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      transparent: true,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcColorFactor,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneFactor,
      depthWrite: false,
    })
    const cloud = new Points(geometry, material)
    cloud.frustumCulled = false
    cloud.visible = false

    return { cloud, geometry, material, uniforms, index, indices, started: -Infinity, expires: -Infinity, priority: 0 }
  }

  setVoice(event: SoundEvent | undefined) {
    const scan = this.scans[maxActivePulses]!
    if (!event) { scan.cloud.visible = false; return }
    this.emit(event, true)
  }

  emit(event: SoundEvent, held = false) {
    if (event.intensity <= 0) return
    const { position, radius, timestamp } = event
    const style = pulseStyle[event.source]
    const pulses = this.scans.slice(0, maxActivePulses)
    const scan = held ? this.scans[maxActivePulses]! : pulses.find((slot) => slot.expires <= timestamp)
      ?? pulses.reduce((first, slot) => slot.priority < first.priority
        || (slot.priority === first.priority && slot.started < first.started) ? slot : first)
    if (!held && scan.expires > timestamp && scan.priority > style.priority) return
    const minX = position.x - radius
    const maxX = position.x + radius
    const minZ = position.z - radius
    const maxZ = position.z + radius
    const radiusSquared = radius * radius
    const blockers = occluders.filter(({ min, max }) => min.x <= maxX && max.x >= minX && min.z <= maxZ && max.z >= minZ)

    let count = 0
    for (let x = Math.floor(minX / cellSize); x <= Math.floor(maxX / cellSize); x++) {
      for (let z = Math.floor(minZ / cellSize); z <= Math.floor(maxZ / cellSize); z++) {
        const cell = this.cloud.cells.get(`${x},${z}`)
        if (!cell) continue
        const rayMinX = Math.min(position.x, x * cellSize)
        const rayMaxX = Math.max(position.x, (x + 1) * cellSize)
        const rayMinZ = Math.min(position.z, z * cellSize)
        const rayMaxZ = Math.max(position.z, (z + 1) * cellSize)
        const nearbyBlockers = blockers.filter(({ min, max }) =>
          min.x <= rayMaxX && max.x >= rayMinX && min.z <= rayMaxZ && max.z >= rayMinZ)
        for (const index of cell) {
          const point = this.cloud.samples[index]!
          const dx = point.x - position.x
          const dy = point.y - position.y
          const dz = point.z - position.z
          if (dx * dx + dy * dy + dz * dz <= radiusSquared && !segmentBlocked(position, point, nearbyBlockers)) {
            scan.indices[count++] = index
          }
        }
      }
    }

    scan.geometry.setDrawRange(0, count)
    scan.cloud.visible = count > 0
    if (count === 0) return
    scan.index.clearUpdateRanges()
    scan.index.addUpdateRange(0, count)
    scan.index.needsUpdate = true
    scan.started = timestamp
    scan.expires = held ? Infinity : timestamp + radius / pulseSpeed + maxArrivalDelay + style.fade * maxDecay
    scan.uniforms.origin.value.set(position.x, position.y, position.z)
    scan.uniforms.elapsed.value = 0
    scan.uniforms.held.value = held ? 1 : 0
    scan.priority = style.priority
    scan.uniforms.fade.value = style.fade
    scan.uniforms.edgeWidth.value = style.edge
    scan.uniforms.cyanBias.value = style.cyan
    scan.uniforms.strength.value = event.intensity * style.gain
    scan.uniforms.radius.value = radius
    scan.cloud.renderOrder = timestamp
  }

  update(now: number) {
    for (const scan of this.scans) {
      if (scan.cloud.visible) {
        if (now >= scan.expires) scan.cloud.visible = false
        else scan.uniforms.elapsed.value = now - scan.started
      }
    }
  }

  setPixelRatio(ratio: number) {
    for (const scan of this.scans) scan.uniforms.pixelRatio.value = ratio
  }

  dispose() {
    for (const scan of this.scans) {
      scan.geometry.dispose()
      scan.material.dispose()
    }
    this.points.clear()
  }
}
