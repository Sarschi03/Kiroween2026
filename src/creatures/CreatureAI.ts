import type { SoundEvent } from '../audio/SoundEvent'
import { moveWithCollision, segmentBlocked } from '../player/Collision'
import { seededRandom } from '../world/Forest'
import { occluders, spawn, walls } from '../world/Level'
import type { GroundPoint } from '../world/Level'
import { monsterPlacements } from '../world/Monsters'
import type { MonsterKind } from '../world/Monsters'
import { canWalk, monsterRadius, routeTo, smoothRoute } from './Navigation'

export const difficulty = {
  brute: { tier: 'Easy', speed: 1.2, gap: 1.8, hearing: 0.76 },
  crawler: { tier: 'Medium', speed: 1.85, gap: 1.45, hearing: 0.9 },
  spider: { tier: 'Medium', speed: 2.05, gap: 1.25, hearing: 0.84 },
  wraith: { tier: 'Medium', speed: 1.65, gap: 1.55, hearing: 0.94 },
  shellback: { tier: 'Easy', speed: 1.05, gap: 1.85, hearing: 0.7 },
  maw: { tier: 'Hard', speed: 2.55, gap: 1.1, hearing: 0.96 },
  hopper: { tier: 'Hard', speed: 2.65, gap: 1.02, hearing: 0.94 },
  stalker: { tier: 'Very hard', speed: 3.05, gap: 0.95, hearing: 1 },
} as const satisfies Record<MonsterKind, { tier: string; speed: number; gap: number; hearing: number }>

export type CreaturePose = GroundPoint & { index: number; yaw: number; distance: number; walking: boolean }
export type CreatureState = 'idle' | 'patrol' | 'investigate' | 'search' | 'chase' | 'return'
const distanceBetween = (a: GroundPoint, b: GroundPoint) => Math.hypot(a.x - b.x, a.z - b.z)
const soundMemory = 4
const searchDuration = 5

export function isTrainingArea(point: GroundPoint) {
  return point.x >= -5.3 && point.x <= 5.3 && point.z >= -1.3 && point.z <= 5.3
}

/** Hearing uses the shared event's actual reach, with walls attenuating it. */
export function perceivedSound(ear: GroundPoint, event: SoundEvent, sensitivity = 1): number {
  const distance = distanceBetween(ear, event.position)
  const eye = { x: ear.x, y: 1, z: ear.z }
  const blocked = segmentBlocked(eye, event.position, occluders)
  const range = event.radius * sensitivity * (blocked ? 0.42 : 1)
  if (distance > range || range <= 0) return 0
  return event.intensity * (1 - 0.65 * distance / range) * (blocked ? 0.6 : 1)
}

export class CreatureAI {
  readonly placementIndex: number
  pose: CreaturePose
  state: CreatureState = 'idle'
  suspicion = 0
  private readonly random: () => number
  private readonly anchor: GroundPoint
  private readonly patrolStops: GroundPoint[]
  private patrolQueue: GroundPoint[] = []
  private elapsed = 0
  private waitUntil = 0
  private lastHeard: GroundPoint | undefined
  private lastHeardAt = -Infinity
  private lastAlertAt = -Infinity
  private route: GroundPoint[] = []
  private replanIn = 0
  private searchRemaining = 0
  private stuckFor = 0

  constructor(placementIndex: number, runSeed = 0) {
    this.placementIndex = placementIndex
    const placement = monsterPlacements[placementIndex]!
    const seed = Math.imul(placement.seed ^ runSeed, 0x9e3779b1)
    this.random = seededRandom((seed ^ (seed >>> 16)) >>> 0)
    this.patrolStops = [placement, ...(placement.patrol ?? [])]
      .filter((point) => !isTrainingArea(point) && distanceBetween(point, spawn) > 9 && canWalk(point, point))
      .map(({ x, z }) => ({ x, z }))
    const start = runSeed === 0 ? placement : this.patrolStops[Math.floor(this.random() * this.patrolStops.length)] ?? placement
    this.anchor = { x: start.x, z: start.z }
    this.pose = { index: placementIndex, ...this.anchor, yaw: placement.yaw, distance: 0, walking: false }
    this.waitUntil = 8 + this.random() * 5
  }

  get home(): GroundPoint {
    return this.anchor
  }

  get profile() {
    return difficulty[monsterPlacements[this.placementIndex]!.kind]
  }

  get responding() {
    return this.state === 'investigate' || this.state === 'search' || this.state === 'chase'
  }

  audibility(event: SoundEvent) {
    return perceivedSound(this.pose, event, this.profile.hearing)
  }

  hear(event: SoundEvent): boolean {
    const perceived = this.audibility(event)
    if (perceived < 0.075 || event.timestamp < this.lastHeardAt) return false

    // Routine machinery can distract an idle hunter, but cannot continuously
    // refresh a player pursuit or turn every automatic door into a new chase.
    if (event.source === 'machinery' && (this.responding || perceived < 0.16)) return false
    this.lastHeard = { x: event.position.x, z: event.position.z }
    this.lastHeardAt = event.timestamp
    if (event.timestamp - this.lastAlertAt >= 0.55) {
      this.suspicion = Math.min(1, this.suspicion + perceived * (event.source === 'machinery' ? 0.25 : 0.78))
      this.lastAlertAt = event.timestamp
    }
    this.state = this.suspicion >= 0.95 ? 'chase' : 'investigate'
    this.route = []
    this.replanIn = 0
    return true
  }

  /** Player coordinates are deliberately unused: decisions depend on observations. */
  update(dt: number, _player?: GroundPoint, _heading = 0): void {
    this.elapsed += dt
    this.replanIn -= dt
    if (this.elapsed - this.lastHeardAt > 0.7) {
      this.suspicion = Math.max(0, this.suspicion - dt * 0.075)
    }

    if (this.state === 'idle') {
      this.pose.walking = false
      if (this.elapsed >= this.waitUntil) this.state = 'patrol'
      return
    }

    if (this.state === 'patrol') {
      if (!this.route.length) {
        this.route = this.nextPatrolRoute()
        if (!this.route.length) this.rest(2)
      }
    } else if (this.state === 'investigate' || this.state === 'chase') {
      if (!this.lastHeard) {
        this.state = 'return'
      } else if (this.elapsed - this.lastHeardAt > soundMemory
        || distanceBetween(this.pose, this.lastHeard) < (this.state === 'chase' ? this.profile.gap : 0.65)) {
        this.state = 'search'
        this.searchRemaining = searchDuration
        this.route = []
      } else if (this.replanIn <= 0) {
        this.route = this.pathTo(this.lastHeard)
        this.replanIn = 0.5
      }
    } else if (this.state === 'search') {
      this.searchRemaining -= dt
      if (this.searchRemaining <= 0) {
        this.state = 'return'
        this.route = []
        this.replanIn = 0
      } else if (!this.route.length && this.replanIn <= 0) {
        this.route = this.localRoute(this.lastHeard ?? this.pose, 1.5)
        this.replanIn = 0.8
      }
    } else if (this.state === 'return') {
      if (distanceBetween(this.pose, this.home) < 0.55) {
        this.lastHeard = undefined
        this.suspicion = 0
        this.rest(4)
      } else if (this.replanIn <= 0) {
        this.route = this.pathTo(this.home)
        this.replanIn = 1
      }
    }

    while (this.route[0] && distanceBetween(this.pose, this.route[0]) < 0.09) this.route.shift()
    const target = this.route[0]
    if (!target) {
      this.pose.walking = false
      return
    }
    const distance = distanceBetween(this.pose, target)
    const chasing = this.state === 'chase'
    const speed = this.profile.speed * (chasing ? 1 : this.state === 'investigate' ? 0.57 : 0.3)
    const stride = Math.min(distance, speed * dt)
    const dx = (target.x - this.pose.x) / distance
    const dz = (target.z - this.pose.z) / distance
    const next = moveWithCollision(this.pose, { x: dx * stride, z: dz * stride }, monsterRadius, walls)
    const travelled = distanceBetween(this.pose, next)
    const turn = Math.atan2(Math.sin(Math.atan2(dx, dz) - this.pose.yaw), Math.cos(Math.atan2(dx, dz) - this.pose.yaw))
    const turnLimit = dt * (chasing ? 5 : 2.8)
    this.pose = {
      ...this.pose, ...next,
      yaw: this.pose.yaw + Math.max(-turnLimit, Math.min(turnLimit, turn)),
      distance: this.pose.distance + travelled,
      walking: travelled > 0.0001,
    }
    this.stuckFor = travelled < stride * 0.1 ? this.stuckFor + dt : 0
    if (this.stuckFor > 0.75) {
      this.route = []
      this.replanIn = 0.8
      this.stuckFor = 0
      if (this.state === 'patrol') this.rest(2)
    } else if (this.state === 'patrol' && !this.route[1] && distanceBetween(this.pose, target) < 0.1) {
      this.rest(2 + this.random() * 3)
    }
  }

  private pathTo(target: GroundPoint): GroundPoint[] {
    return canWalk(this.pose, target) ? [target] : smoothRoute(this.pose, routeTo(this.pose, target))
  }

  private nextPatrolRoute(): GroundPoint[] {
    if (!this.patrolQueue.length) {
      this.patrolQueue = [...this.patrolStops]
      for (let i = this.patrolQueue.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1))
        const temporary = this.patrolQueue[i]!
        this.patrolQueue[i] = this.patrolQueue[j]!
        this.patrolQueue[j] = temporary
      }
    }
    while (this.patrolQueue.length) {
      const stop = this.patrolQueue.shift()!
      if (distanceBetween(this.pose, stop) < 1.5) continue
      const route = this.pathTo(stop)
      if (route.length && route.every((point) => !isTrainingArea(point) && distanceBetween(point, spawn) >= 8)) return route
    }
    return []
  }

  private localRoute(center: GroundPoint, radius: number): GroundPoint[] {
    for (let attempt = 0; attempt < 6; attempt++) {
      const angle = this.random() * Math.PI * 2
      const length = radius * (0.45 + this.random() * 0.55)
      const target = { x: center.x + Math.cos(angle) * length, z: center.z + Math.sin(angle) * length }
      if (isTrainingArea(target) || distanceBetween(target, spawn) < 8) continue
      // Local patrols stay in their territory instead of taking long routes through the opening.
      if (canWalk(this.pose, target)) return [target]
    }
    return []
  }

  private rest(seconds: number) {
    this.state = 'idle'
    this.waitUntil = this.elapsed + seconds
    this.route = []
    this.pose.walking = false
  }
}
