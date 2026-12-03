import { Group, Points, ShaderMaterial } from 'three'
import type { CreaturePose } from '../creatures/CreatureAI'
import type { SoundEvent } from '../audio/SoundEvent'
import { pulseSpeed } from '../audio/SoundEvent'
import { segmentBlocked } from '../player/Collision'
import { occluders } from '../world/Level'
import { monsterPlacements } from '../world/Monsters'
import { createMonsterGeometry } from './MonsterModels'
import vertexShader from './shaders/monster.vert.glsl?raw'
import fragmentShader from './shaders/monster.frag.glsl?raw'

/** How long (seconds) a monster stays lit after a pulse reaches it. */
const REVEAL_DURATION = 1.6
/** Time for the glow to fully fade after the reveal. */
const FADE_DURATION = 0.9

interface Cloud {
  points: Points
  material: ShaderMaterial
  uniforms: {
    clock: { value: number }
    pixelRatio: { value: number }
    stride: { value: number }
    walking: { value: number }
    motion: { value: number }
    visibility: { value: number }
  }
  revealedAt: number
}

/**
 * Point-cloud renderers for every monster placement. Each cloud has its own
 * material so several creatures can be revealed at once.
 */
export class MonsterClouds {
  readonly points = new Group()
  private readonly clouds: Cloud[] = monsterPlacements.map(({ kind, x, z, yaw, seed }) => {
    const uniforms = {
      clock: { value: 0 },
      pixelRatio: { value: 1 },
      stride: { value: 0 },
      walking: { value: 0 },
      motion: { value: 1 },
      visibility: { value: 0.0 },
    }
    const material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      transparent: true,
      depthWrite: false,
      depthTest: true,
    })
    const points = new Points(createMonsterGeometry(kind, seed), material)
    points.position.set(x, 0, z)
    points.rotation.y = yaw
    points.name = kind
    points.visible = false
    // The vertex shader displaces points, so culling could clip the cloud
    // mid-stride — always render when visible.
    points.frustumCulled = false
    points.renderOrder = 1e6
    this.points.add(points)
    return { points, material, uniforms, revealedAt: -Infinity }
  })

  update(now: number, reducedMotion: boolean, poses: readonly CreaturePose[]): void {
    this.clouds.forEach((cloud, index) => {
      const pose = poses.find((p) => p.index === index)
      if (!pose) {
        cloud.points.visible = false
        return
      }

      const age = now - cloud.revealedAt
      const revealing = age < REVEAL_DURATION
      const fading = age < REVEAL_DURATION + FADE_DURATION

      cloud.points.visible = fading && age >= 0
      if (!fading) return

      cloud.points.position.set(pose.x, 0, pose.z)
      cloud.points.rotation.y = pose.yaw
      cloud.uniforms.stride.value = pose.distance
      cloud.uniforms.walking.value = pose.walking ? 1 : 0
      cloud.uniforms.motion.value = reducedMotion ? 0.32 : 1
      cloud.uniforms.clock.value = reducedMotion ? 0 : now

      const vis = revealing
        ? Math.min(1, age / 0.12)                      // flash on
        : 1 - (age - REVEAL_DURATION) / FADE_DURATION  // then fade
      cloud.uniforms.visibility.value = Math.max(0, vis)
    })
  }

  /**
   * Called by EchoRenderer when a SoundEvent pulse is emitted. Every
   * active creature the pulse reaches gets revealed (with travel time).
   */
  onPulse(event: SoundEvent, poses: readonly CreaturePose[], now: number): void {
    this.clouds.forEach((cloud, index) => {
      const pose = poses.find((p) => p.index === index)
      if (!pose) return
      const dx = event.position.x - pose.x
      const dz = event.position.z - pose.z
      const dist = Math.hypot(dx, dz)
      const target = { x: pose.x, y: 1, z: pose.z }
      if (segmentBlocked(event.position, target, occluders)) return
      if (dist > event.radius) return  // pulse doesn't reach this creature
      const arrival = event.timestamp + dist / pulseSpeed
      const effectiveReveal = Math.max(now, arrival)
      if (effectiveReveal > cloud.revealedAt - 0.3) cloud.revealedAt = effectiveReveal
    })
  }

  setPixelRatio(ratio: number): void {
    for (const cloud of this.clouds) cloud.uniforms.pixelRatio.value = ratio
  }

  dispose(): void {
    for (const cloud of this.clouds) {
      cloud.points.geometry.dispose()
      cloud.material.dispose()
    }
    this.points.clear()
  }
}
