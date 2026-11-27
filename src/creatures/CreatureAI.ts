import { moveWithCollision } from '../player/Collision'
import { walls } from '../world/Level'
import type { GroundPoint } from '../world/Level'
import { monsterPlacements } from '../world/Monsters'
import type { MonsterKind } from '../world/Monsters'
import { canWalk, monsterRadius, routeTo } from './Navigation'

export const difficulty = {
  brute: { tier: 'Easy', speed: 1.05, gap: 1.8 },
  crawler: { tier: 'Medium', speed: 1.82, gap: 1.45 },
  spider: { tier: 'Medium', speed: 2.1, gap: 1.25 },
  wraith: { tier: 'Medium', speed: 1.65, gap: 1.55 },
  shellback: { tier: 'Easy', speed: 0.88, gap: 1.85 },
  maw: { tier: 'Hard', speed: 2.55, gap: 1.1 },
  hopper: { tier: 'Hard', speed: 2.7, gap: 1.02 },
  stalker: { tier: 'Very hard', speed: 3.12, gap: 0.95 },
} as const satisfies Record<MonsterKind, { tier: string; speed: number; gap: number }>

export type CreaturePose = GroundPoint & { index: number; yaw: number; distance: number; walking: boolean }
const distanceBetween = (a: GroundPoint, b: GroundPoint) => Math.hypot(a.x - b.x, a.z - b.z)

function initialPose(index: number): CreaturePose {
  const { x, z, yaw } = monsterPlacements[index]!
  return { index, x, z, yaw, distance: 0, walking: false }
}

export class CreatureAI {
  pose = initialPose(0)
  private route: GroundPoint[] = []
  private replanIn = 0

  update(dt: number, player: GroundPoint) {
    const current = monsterPlacements[this.pose.index]!
    const currentRange = distanceBetween(player, current)
    if (currentRange > 5.5) {
      const nearest = monsterPlacements.reduce((best, candidate, index) =>
        distanceBetween(candidate, player) < distanceBetween(monsterPlacements[best]!, player) ? index : best, this.pose.index)
      if (distanceBetween(player, monsterPlacements[nearest]!) + 1.6 < currentRange) {
        this.pose = initialPose(nearest)
        this.route = []
        this.replanIn = 0
      }
    }

    const pose = this.pose
    const profile = difficulty[monsterPlacements[pose.index]!.kind]
    const playerRange = distanceBetween(pose, player)
    const visiblePath = canWalk(pose, player)
    this.replanIn -= dt
    if (!visiblePath && this.replanIn <= 0) {
      this.route = routeTo(pose, player)
      this.replanIn = 0.4
    }
    while (this.route[0] && distanceBetween(this.route[0], pose) < 0.06) this.route.shift()
    const target = visiblePath ? player : this.route[0]
    const range = target ? distanceBetween(pose, target) : 0
    const step = Math.min(profile.speed * dt, visiblePath ? Math.max(0, playerRange - profile.gap) : range)
    if (!target || step <= 0 || range < 0.0001) {
      pose.walking = false
      return
    }

    const dx = target.x - pose.x
    const dz = target.z - pose.z
    const next = moveWithCollision(pose, { x: dx * step / range, z: dz * step / range }, monsterRadius, walls)
    const travelled = distanceBetween(pose, next)
    this.pose = {
      ...pose, ...next, yaw: Math.atan2(dx, dz),
      distance: pose.distance + travelled,
      walking: travelled > 0.0001,
    }
  }
}
