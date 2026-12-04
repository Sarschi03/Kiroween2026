import type { DeliveryStatus } from './DeliveryObjective'
import { segmentBlocked } from '../player/Collision'
import { occluders, type Point } from './Level'

export const emergencyExit: Point = { x: 0.72, y: 1.1, z: -5.7 }
export const safeOpening = 30
export const powerUpTime = 15
export type RunPhase = 'awakening' | 'discovery' | 'retrieval' | 'powering' | 'escape' | 'victory' | 'dead'

export function withinReach(player: Point, target: Point) {
  return Math.hypot(player.x - target.x, player.z - target.z) <= 1.8
    && !segmentBlocked(player, target, occluders)
}

export class Objectives {
  phase: RunPhase = 'awakening'
  powerReadyAt = Infinity
  health = 100
  hits = 0
  private nextHit = 0

  update(now: number) {
    if (this.phase === 'awakening' && now >= safeOpening) this.phase = 'discovery'
    if (this.phase === 'powering' && now >= this.powerReadyAt) this.phase = 'escape'
  }

  inspectExit(player: Point): boolean {
    if (!withinReach(player, emergencyExit)) return false
    if (this.phase === 'awakening' || this.phase === 'discovery') this.phase = 'retrieval'
    else if (this.phase === 'escape') this.phase = 'victory'
    return true
  }

  restorePower(status: DeliveryStatus, now: number) {
    if (this.phase !== 'retrieval' || status !== 'delivered') return false
    this.phase = 'powering'
    this.powerReadyAt = now + powerUpTime
    return true
  }

  takeHit(amount: number, now: number) {
    if (now < safeOpening || now < this.nextHit || this.phase === 'victory' || this.phase === 'dead') return false
    this.nextHit = now + 1.35
    this.hits++
    this.health = Math.max(0, this.health - amount)
    if (this.health === 0) this.phase = 'dead'
    return true
  }
}
