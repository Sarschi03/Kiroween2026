import { Group, Points, ShaderMaterial } from 'three'
import type { CreaturePose } from '../creatures/CreatureAI'
import { monsterPlacements } from '../world/Monsters'
import { createMonsterGeometry } from './MonsterModels'
import vertexShader from './shaders/monster.vert.glsl?raw'
import fragmentShader from './shaders/monster.frag.glsl?raw'

export class MonsterClouds {
  readonly points = new Group()
  private readonly uniforms = { clock: { value: 0 }, pixelRatio: { value: 1 }, stride: { value: 0 }, walking: { value: 0 } }
  private readonly material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: this.uniforms,
    transparent: true,
    depthWrite: false,
  })
  private readonly clouds = monsterPlacements.map(({ kind, x, z, yaw, seed }, index) => {
    const cloud = new Points(createMonsterGeometry(kind, seed), this.material)
    cloud.position.set(x, 0, z)
    cloud.rotation.y = yaw
    cloud.name = kind
    cloud.visible = index === 0
    cloud.renderOrder = 1e6
    this.points.add(cloud)
    return cloud
  })

  private visibleIndex = 0

  update(now: number, reducedMotion: boolean, pose: CreaturePose) {
    if (this.visibleIndex !== pose.index) {
      this.clouds[this.visibleIndex]!.visible = false
      this.visibleIndex = pose.index
    }
    const cloud = this.clouds[pose.index]!
    cloud.visible = true
    cloud.position.set(pose.x, 0, pose.z)
    cloud.rotation.y = pose.yaw
    this.uniforms.stride.value = pose.distance
    this.uniforms.walking.value = pose.walking ? 1 : 0
    this.uniforms.clock.value = reducedMotion ? 0 : now
  }

  setPixelRatio(ratio: number) {
    this.uniforms.pixelRatio.value = ratio
  }

  dispose() {
    for (const cloud of this.clouds) cloud.geometry.dispose()
    this.material.dispose()
    this.points.clear()
  }
}
