import { BoxGeometry, Color, InstancedMesh, Matrix4, MeshBasicMaterial, Scene, WebGLRenderer } from 'three'
import type { PerspectiveCamera } from 'three'
import type { CreaturePose } from '../creatures/CreatureAI'
import { depthBlocks } from '../world/Level'
import type { SoundEvent } from '../audio/SoundEvent'
import { ParticleSystem } from './ParticleSystem'
import { MonsterClouds } from './MonsterClouds'

export class EchoRenderer {
  addWorldObject(object: import('three').Object3D) {
    this.scene.add(object)
  }

  removeWorldObject(object: import('three').Object3D) {
    this.scene.remove(object)
  }

  private readonly renderer: WebGLRenderer
  private readonly scene = new Scene()
  private readonly particles: ParticleSystem
  private readonly monsters: MonsterClouds
  private readonly depthGeometry = new BoxGeometry(1, 1, 1)
  private readonly depthMaterial = new MeshBasicMaterial({ colorWrite: false })
  private readonly blockers: InstancedMesh
  private readonly resizeObserver: ResizeObserver
  private clock = 0

  constructor(canvas: HTMLCanvasElement, private readonly camera: PerspectiveCamera) {
    this.renderer = new WebGLRenderer({ canvas, powerPreference: 'high-performance', antialias: false })
    this.particles = new ParticleSystem()
    this.monsters = new MonsterClouds()
    this.scene.background = new Color('#050709')

    this.blockers = new InstancedMesh(this.depthGeometry, this.depthMaterial, depthBlocks.length)
    const matrix = new Matrix4()
    depthBlocks.forEach(({ min, max }, index) => {
      matrix.makeScale(max.x - min.x, max.y - min.y, max.z - min.z)
      matrix.setPosition((min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2)
      this.blockers.setMatrixAt(index, matrix)
    })
    this.scene.add(this.blockers, this.particles.points, this.monsters.points)
    this.resizeObserver = new ResizeObserver(() => this.resize(canvas))
    this.resizeObserver.observe(canvas)
    this.resize(canvas)
  }

  private resize(canvas: HTMLCanvasElement) {
    const width = Math.max(1, canvas.clientWidth)
    const height = Math.max(1, canvas.clientHeight)
    const ratio = Math.min(window.devicePixelRatio, 1.5)
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(width, height, false)
    this.particles.setPixelRatio(ratio)
    this.monsters.setPixelRatio(ratio)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.draw()
  }

  setVoice(event?: SoundEvent, poses: readonly CreaturePose[] = []) {
    this.particles.setVoice(event)
    if (event) this.monsters.onPulse(event, poses, this.clock)
  }

  emit(event: SoundEvent, poses: readonly CreaturePose[]) {
    this.particles.emit(event)
    this.monsters.onPulse(event, poses, this.clock)
  }

  update(now: number, reducedMotion: boolean, creatures: readonly CreaturePose[]) {
    this.clock = now
    this.particles.update(now)
    this.monsters.update(now, reducedMotion, creatures)
  }

  draw() {
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.resizeObserver.disconnect()
    this.particles.dispose()
    this.monsters.dispose()
    this.blockers.dispose()
    this.depthGeometry.dispose()
    this.depthMaterial.dispose()
    this.renderer.dispose()
  }
}
