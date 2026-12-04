import { invalidateNavigation } from '../creatures/Navigation'
import {
  Box3, BoxGeometry, BufferAttribute, BufferGeometry, CustomBlending, DynamicDrawUsage,
  Group, Mesh, MeshBasicMaterial, OneFactor, OneMinusSrcColorFactor, Points,
  ShaderMaterial, Vector3, ZeroFactor,
} from 'three'
import { createSoundEvent, pulseSpeed, type SoundEvent } from '../audio/SoundEvent'
import { segmentBlocked } from '../player/Collision'
import { pulseStyle } from '../rendering/PulseStyle'
import vertexShader from '../rendering/shaders/echo.vert.glsl?raw'
import fragmentShader from '../rendering/shaders/echo.frag.glsl?raw'
import { seededRandom } from './Forest'
import { occluders, walls, type Block, type GroundPoint, type Point } from './Level'

export const movingObjectDefinitions = [
  { id: 'specimen-carriage', kind: 'carriage', x: -1.6, z: -26.4, width: 0.8, height: 0.5, depth: 0.65 },
  { id: 'archive-press', kind: 'press', x: -7.5, z: -24, width: 1.1, height: 0.65, depth: 0.85 },
  { id: 'lab-press', kind: 'press', x: -8.5, z: -4, width: 0.88, height: 0.58, depth: 0.78 },
  { id: 'service-slider', kind: 'slider', x: 6, z: -6, width: 1.94, height: 2.45, depth: 0.18 },
  { id: 'laboratory-gate', kind: 'gate', x: -3, z: -6, width: 0.18, height: 2.5, depth: 1.94 },
  { id: 'research-gate', kind: 'gate', x: -3, z: -16, width: 0.18, height: 2.5, depth: 1.94 },
  { id: 'north-drawbridge', kind: 'bridge', x: 0, z: -12, width: 1.94, height: 0.12, depth: 2 },
] as const

type Definition = typeof movingObjectDefinitions[number]
type Sample = { object: number; local: Vector3; normal: Vector3 }
const removeBlock = (list: Block[], block: Block | undefined) => {
  if (!block) return
  const index = list.indexOf(block)
  if (index >= 0) list.splice(index, 1)
}

/** Fixed-step mechanics, current-pose depth meshes and a small pulse-revealed surface cloud. */
export class MovingObjects {
  readonly group = new Group()
  private readonly depthMaterial = new MeshBasicMaterial({ colorWrite: false })
  private readonly objects: {
    definition: Definition; pivot: Group; mesh: Mesh<BoxGeometry, MeshBasicMaterial>;
    progress: number; hold: number; collision?: Block; occluder?: Block; lastSound: number;
  }[] = []
  private readonly samples: Sample[] = []
  private readonly geometry = new BufferGeometry()
  private readonly positions: BufferAttribute
  private readonly normals: BufferAttribute
  private readonly scans: ReturnType<MovingObjects['createScan']>[] = []
  private listener: Point = { x: 0, y: 1.6, z: 3.5 }
  private occupants: readonly GroundPoint[] = []
  private clock = 0
  private lastVisibilityRefresh = -Infinity
  private samplesDirty = true
  private readonly vector = new Vector3()
  private readonly box = new Box3()

  constructor(private readonly publish: (event: SoundEvent) => void) {
    const random = seededRandom(8081)
    movingObjectDefinitions.forEach((definition, object) => {
      const { x, z, width, height, depth, kind } = definition
      const pivot = new Group()
      pivot.name = definition.id
      pivot.position.set(x, 0, z)
      const mesh = new Mesh(new BoxGeometry(width, height, depth), this.depthMaterial)
      mesh.position.set(0, height / 2, kind === 'bridge' ? -depth / 2 : 0)
      pivot.add(mesh)
      this.group.add(pivot)
      this.objects.push({ definition, pivot, mesh, progress: 0, hold: 0, lastSound: -Infinity })

      // Sample once in local space; transform these reusable buffers as machinery moves.
      const extents = [width, height, depth]
      for (let axis = 0; axis < 3; axis++) {
        const u = (axis + 1) % 3
        const v = (axis + 2) % 3
        const count = Math.ceil(extents[u]! * extents[v]! * 70)
        for (const sign of [-1, 1]) {
          for (let i = 0; i < count; i++) {
            const local = new Vector3()
            local.setComponent(axis, sign * (extents[axis]! / 2 + 0.018))
            local.setComponent(u, (random() - 0.5) * extents[u]!)
            local.setComponent(v, (random() - 0.5) * extents[v]!)
            const normal = new Vector3().setComponent(axis, sign)
            this.samples.push({ object, local, normal })
          }
        }
      }
    })
    this.positions = new BufferAttribute(new Float32Array(this.samples.length * 3), 3).setUsage(DynamicDrawUsage)
    this.normals = new BufferAttribute(new Float32Array(this.samples.length * 3), 3).setUsage(DynamicDrawUsage)
    this.geometry.setAttribute('position', this.positions)
    this.geometry.setAttribute('normal', this.normals)
    this.geometry.setAttribute('variation', new BufferAttribute(Float32Array.from(
      this.samples.flatMap(() => [0.7 + random() * 0.5, 0.7 + random() * 0.5, 0.8, 0.9])), 4))
    this.geometry.setAttribute('toneAndSeed', new BufferAttribute(Float32Array.from(
      this.samples.flatMap(() => [3, random()])), 2))
    for (let i = 0; i < 4; i++) this.scans.push(this.createScan())
    this.update(0, 0)
  }

  private createScan() {
    const geometry = new BufferGeometry()
    for (const [name, attribute] of Object.entries(this.geometry.attributes)) geometry.setAttribute(name, attribute)
    const indices = new Uint16Array(this.samples.length)
    const index = new BufferAttribute(indices, 1).setUsage(DynamicDrawUsage)
    geometry.setIndex(index)
    geometry.setDrawRange(0, 0)
    const uniforms = {
      pixelRatio: { value: Math.min(globalThis.devicePixelRatio || 1, 1.5) },
      origin: { value: new Vector3() }, elapsed: { value: 0 }, strength: { value: 0 },
      radius: { value: 1 }, speed: { value: pulseSpeed }, fade: { value: 1.4 },
      edgeWidth: { value: 0.09 }, cyanBias: { value: 0 }, arrivalDelay: { value: 0.038 },
    }
    const material = new ShaderMaterial({
      vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false,
      blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcColorFactor,
      blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
    })
    const points = new Points(geometry, material)
    points.frustumCulled = false
    points.visible = false
    this.group.add(points)
    return { geometry, indices, index, uniforms, material, points, event: undefined as SoundEvent | undefined }
  }

  setListenerPosition(position: Point, occupants: readonly GroundPoint[] = []) {
    this.listener = position
    this.occupants = occupants
  }

  hear(event: SoundEvent) {
    if (event.source === 'machinery') return // Machinery must not retrigger itself.
    this.trigger(event.position, event.intensity)
  }

  private trigger(position: Point, intensity: number) {
    for (const object of this.objects) {
      const { x, z, kind } = object.definition
      if (intensity > (kind === 'bridge' ? 0.75 : 0.6)
        && Math.hypot(position.x - x, position.z - z) < 5) object.hold = 8
    }
  }

  update(dt: number, soundIntensity: number) {
    this.clock += Math.max(0, dt)
    this.trigger(this.listener, soundIntensity)
    let moved = false
    let collisionChanged = false
    for (const object of this.objects) {
      object.hold = Math.max(0, object.hold - dt)
      const { kind, x, z, height } = object.definition
      const cycleOpen = kind === 'slider' && this.clock % 16 > 8 && this.clock % 16 < 13
      // Hold an opening while occupied: no closing panel can trap/crush the player.
      const occupied = object.progress > 0 && (Math.hypot(this.listener.x - x, this.listener.z - z) < 3.2
        || this.occupants.some((point) => Math.abs(point.x - x) < object.definition.width / 2 + 0.4
          && Math.abs(point.z - z) < object.definition.depth / 2 + 0.4))
      const target = object.hold > 0 || cycleOpen || occupied ? 1 : 0
      const previous = object.progress
      object.progress += Math.sign(target - previous) * Math.min(Math.abs(target - previous), dt / (kind === 'bridge' ? 2.4 : 1.5))
      if (kind === 'press' || kind === 'carriage') object.progress = 0.5 + 0.5 * Math.sin(this.clock * 0.85 + x)
      moved ||= previous !== object.progress
      if (object.occluder && previous === object.progress) continue
      this.samplesDirty = true
      if (kind === 'bridge') object.pivot.rotation.x = (1 - object.progress) * Math.PI / 2
      else if (kind === 'carriage') object.pivot.position.set(x + (object.progress - 0.5) * 2.8, 0.61, z)
      else object.pivot.position.y = object.progress * (height + 0.2)
      object.pivot.updateMatrixWorld(true)
      if (!object.occluder || previous !== object.progress) {
        removeBlock(occluders, object.occluder)
        this.box.copy(object.mesh.geometry.boundingBox ?? this.computeBox(object.mesh.geometry)).applyMatrix4(object.mesh.matrixWorld)
        object.occluder = {
          min: { x: this.box.min.x, y: this.box.min.y, z: this.box.min.z },
          max: { x: this.box.max.x, y: this.box.max.y, z: this.box.max.z },
        }
        occluders.push(object.occluder)
        const blocksMovement = kind !== 'carriage' && (kind === 'press' || object.progress < 0.96)
        if (!blocksMovement && object.collision) {
          removeBlock(walls, object.collision)
          object.collision = undefined
          collisionChanged = true
        } else if (blocksMovement && !object.collision) {
          collisionChanged = true
          const width = object.definition.width
          const depth = kind === 'bridge' ? 0.2 : object.definition.depth
          object.collision = {
            min: { x: x - width / 2, y: 0, z: z - depth / 2 },
            max: { x: x + width / 2, y: 2.5, z: z + depth / 2 },
          }
          walls.push(object.collision)
        }
      }
      if (dt > 0 && ((kind !== 'press' && kind !== 'carriage') || object.progress < 0.03) && previous !== object.progress && this.clock - object.lastSound >= 0.9) {
        object.lastSound = this.clock
        this.publish(createSoundEvent({ x, y: 1, z }, 0.42, 'machinery', this.clock))
      }
    }
    if (collisionChanged) invalidateNavigation()
    this.samplesDirty ||= moved
    for (const scan of this.scans) {
      if (!scan.event) continue
      const elapsed = this.clock - scan.event.timestamp
      scan.points.visible = elapsed < scan.event.radius / pulseSpeed + 2.2
      scan.uniforms.elapsed.value = elapsed
      if (!scan.points.visible) scan.event = undefined
      else if (moved && this.clock - this.lastVisibilityRefresh > 0.15) this.selectSamples(scan, scan.event)
    }
    if (moved && this.clock - this.lastVisibilityRefresh > 0.15) this.lastVisibilityRefresh = this.clock
    if (this.scans.some(({ points }) => points.visible)) this.updateSamples()
  }

  private updateSamples() {
    if (!this.samplesDirty) return
    this.samplesDirty = false
    for (let i = 0; i < this.samples.length; i++) {
      const sample = this.samples[i]!
      const matrix = this.objects[sample.object]!.mesh.matrixWorld
      this.vector.copy(sample.local).applyMatrix4(matrix)
      this.positions.setXYZ(i, this.vector.x, this.vector.y, this.vector.z)
      this.vector.copy(sample.normal).transformDirection(matrix)
      this.normals.setXYZ(i, this.vector.x, this.vector.y, this.vector.z)
    }
    this.positions.needsUpdate = true
    this.normals.needsUpdate = true
  }

  private computeBox(geometry: BoxGeometry) {
    geometry.computeBoundingBox()
    return geometry.boundingBox!
  }

  emit(event: SoundEvent) {
    if (event.intensity <= 0) return
    const style = pulseStyle[event.source]
    const scan = this.scans.find((slot) => !slot.event)
      ?? this.scans.reduce((a, b) => {
        const priorityA = pulseStyle[a.event!.source].priority
        const priorityB = pulseStyle[b.event!.source].priority
        return priorityA < priorityB || (priorityA === priorityB && a.event!.timestamp < b.event!.timestamp) ? a : b
      })
    if (scan.event && pulseStyle[scan.event.source].priority > style.priority) return
    this.selectSamples(scan, event)
    scan.event = event
    scan.points.visible = scan.geometry.drawRange.count > 0
    scan.uniforms.origin.value.set(event.position.x, event.position.y, event.position.z)
    scan.uniforms.radius.value = event.radius
    scan.uniforms.elapsed.value = 0
    scan.uniforms.strength.value = event.intensity * style.gain
    scan.uniforms.fade.value = style.fade
    scan.uniforms.edgeWidth.value = style.edge
  }

  private selectSamples(scan: ReturnType<MovingObjects['createScan']>, event: SoundEvent) {
    this.updateSamples()
    const { position, radius } = event
    const nearby = occluders.filter(({ min, max }) => min.x <= position.x + radius && max.x >= position.x - radius
      && min.z <= position.z + radius && max.z >= position.z - radius)
    // The bridge's conservative acoustic AABB encloses its tilted surface. Its actual
    // depth mesh handles self-occlusion; use other blockers for its surface returns.
    const blockersByObject = this.objects.map((object) => nearby.filter((block) => block !== object.occluder))
    let count = 0
    for (let i = 0; i < this.samples.length; i++) {
      const point = { x: this.positions.getX(i), y: this.positions.getY(i), z: this.positions.getZ(i) }
      if (Math.hypot(point.x - event.position.x, point.y - event.position.y, point.z - event.position.z) <= event.radius
        && !segmentBlocked(event.position, point, blockersByObject[this.samples[i]!.object]!)) scan.indices[count++] = i
    }
    scan.index.needsUpdate = true
    scan.geometry.setDrawRange(0, count)
  }

  dispose() {
    for (const object of this.objects) {
      removeBlock(walls, object.collision)
      removeBlock(occluders, object.occluder)
      object.mesh.geometry.dispose()
    }
    for (const scan of this.scans) {
      scan.geometry.dispose()
      scan.material.dispose()
    }
    this.geometry.dispose()
    this.depthMaterial.dispose()
    this.group.clear()
    invalidateNavigation()
  }
}
