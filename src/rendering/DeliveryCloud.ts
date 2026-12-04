import { BufferAttribute, BufferGeometry, Color, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, Points, ShaderMaterial, Vector3 } from 'three'
import type { PerspectiveCamera } from 'three'
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js'
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js'
import ghostSvg from './assets/kiro-ghost.svg?raw'
import { seededRandom } from '../world/Forest'
import { logoDestination, logoPickup, type DeliveryStatus } from '../world/DeliveryObjective'
import { pulseSpeed, type SoundEvent } from '../audio/SoundEvent'
import { segmentBlocked } from '../player/Collision'
import { emergencyExit, type RunPhase } from '../world/Objectives'
import { occluders } from '../world/Level'

const vertexShader = `
attribute float grain;
varying float strength;
void main() {
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  strength = 0.3 + grain * 0.7;
  gl_PointSize = clamp((1.1 + grain * grain * 2.0) * 2.0 / max(0.7, -view.z), 1.0, 4.0);
  gl_Position = projectionMatrix * view;
}`
const fragmentShader = `
uniform vec3 tint;
uniform float light;
varying float strength;
void main() {
  float radius = length(gl_PointCoord - 0.5) * 2.0;
  if (radius > 1.0 || light < 0.005) discard;
  gl_FragColor = vec4(tint * (0.65 + strength * 0.35), (1.0 - smoothstep(0.2, 1.0, radius)) * strength * light);
}`

/** Official ghost outline, sampled once on an extruded surface with open eyes. */
function ghostGeometry(): BufferGeometry {
  const paths = new SVGLoader().parse(ghostSvg).paths
  const shape = SVGLoader.createShapes(paths[0]!)[0]!
  shape.holes.push(...paths.slice(1).flatMap((path) => path.subPaths))
  const surface = new ExtrudeGeometry(shape, { depth: 32, bevelEnabled: false, curveSegments: 22 })
  surface.translate(-600, -600, -16).scale(1 / 850, -1 / 850, 1 / 850)
  const material = new MeshBasicMaterial()
  const mesh = new Mesh(surface, material)
  const random = seededRandom(2026)
  const sampler = new MeshSurfaceSampler(mesh) as MeshSurfaceSampler & { setRandomGenerator: (random: () => number) => MeshSurfaceSampler }
  sampler.setRandomGenerator(random).build()
  const positions: number[] = []
  const grains: number[] = []
  const point = new Vector3()
  for (let i = 0; i < 2200; i++) {
    sampler.sample(point)
    positions.push(point.x, point.y, point.z)
    grains.push(random())
  }
  if (sampler.geometry !== surface) sampler.geometry.dispose()
  surface.dispose()
  material.dispose()
  return new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
    .setAttribute('grain', new BufferAttribute(new Float32Array(grains), 1))
}

export class DeliveryCloud {
  readonly group = new Group()
  private readonly logo = new Points(ghostGeometry(), this.material('#BA91FF'))
  private readonly dock: Points<BufferGeometry, ShaderMaterial>
  private readonly exit: Points<BufferGeometry, ShaderMaterial>
  private readonly offset = new Vector3()
  private returns: { arrival: number; end: number }[] = []

  constructor() {
    const random = seededRandom(481)
    const points: number[] = []
    const grains: number[] = []
    for (let i = 0; i < 550; i++) {
      const angle = random() * Math.PI * 2
      const radius = 0.9 + random() * 0.16
      points.push(Math.cos(angle) * radius, random() * 0.04, Math.sin(angle) * radius)
      grains.push(random())
    }
    const geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
      .setAttribute('grain', new BufferAttribute(new Float32Array(grains), 1))
    this.dock = new Points(geometry, this.material('#FFBA49'))
    this.dock.position.set(logoDestination.x, 0.08, logoDestination.z)
    this.exit = new Points(geometry, this.material('#f0efed'))
    this.exit.scale.setScalar(0.55)
    this.exit.position.set(emergencyExit.x - 0.12, emergencyExit.y, emergencyExit.z)
    this.exit.rotation.z = Math.PI / 2
    this.group.add(this.logo, this.dock, this.exit)
  }

  private material(color: string) {
    return new ShaderMaterial({ vertexShader, fragmentShader, transparent: true, depthWrite: false,
      uniforms: { tint: { value: new Color(color) }, light: { value: 0 } } })
  }

  onPulse(event: SoundEvent, status: DeliveryStatus) {
    if (status !== 'waiting') return
    const distance = Math.hypot(event.position.x - logoPickup.x, event.position.y - logoPickup.y, event.position.z - logoPickup.z)
    if (distance > event.radius || segmentBlocked(event.position, logoPickup, occluders)) return
    const arrival = event.timestamp + distance / pulseSpeed
    this.returns.push({ arrival, end: arrival + 2.5 })
    if (this.returns.length > 12) this.returns.shift()
  }

  update(camera: PerspectiveCamera, status: DeliveryStatus, now: number, lastSignal: number, phase: RunPhase) {
    this.returns = this.returns.filter((pulse) => pulse.end > now)
    this.logo.visible = phase === 'retrieval' || status === 'delivered'
    this.exit.visible = phase === 'awakening' || phase === 'discovery' || phase === 'escape'
    const exitDistance = camera.position.distanceTo(this.exit.position)
    this.exit.material.uniforms.light!.value = Math.max(0, 1 - exitDistance / 4) * 0.8
    this.logo.quaternion.copy(camera.quaternion)
    if (status === 'carrying') {
      this.offset.set(0.36, -0.28, -0.9).applyQuaternion(camera.quaternion).add(camera.position)
      this.logo.position.copy(this.offset)
      this.logo.scale.setScalar(0.36)
      const flash = Math.max(0, 1 - (now - lastSignal) / 0.5)
      this.logo.material.uniforms.light!.value = 0.5 + flash * 0.5
    } else {
      this.logo.position.copy(status === 'delivered' ? logoDestination : logoPickup)
      this.logo.scale.setScalar(1)
      this.logo.material.uniforms.light!.value = status === 'delivered' ? 1
        : Math.max(0, ...this.returns.map((pulse) => now < pulse.arrival ? 0 : Math.min(1, (pulse.end - now) / 1.4)))
    }
    const distance = camera.position.distanceTo(this.dock.position)
    this.dock.material.uniforms.light!.value = status === 'carrying' && distance < 10 ? Math.max(0, 0.65 * (1 - distance / 10)) : 0
  }

  dispose() {
    this.exit.material.dispose()
    for (const object of [this.logo, this.dock]) {
      object.geometry.dispose()
      object.material.dispose()
    }
    this.group.clear()
  }
}
