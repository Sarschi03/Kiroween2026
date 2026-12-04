import { createSoundEvent, type SoundEvent } from '../audio/SoundEvent'
import { segmentBlocked } from '../player/Collision'
import { occluders, type Block, type Point } from './Level'

export const logoPickup: Point = { x: -7.3, y: 1.05, z: -8 }
export const logoDestination: Point = { x: 33, y: 0.6, z: -10 }
export type DeliveryStatus = 'waiting' | 'carrying' | 'delivered'
export const cargoIntervalMin = 4
export const cargoIntervalMax = 9

/** Simulation time owns cadence, so pausing cannot create a burst of signals. */
export class DeliveryObjective {
  status: DeliveryStatus = 'waiting'
  nextSignal = Infinity
  lastSignal = -Infinity

  constructor(private readonly random: () => number = Math.random) {}

  interact(player: Point, now: number, blockers: readonly Block[] = occluders): boolean {
    if (this.status === 'delivered') return false
    const target = this.status === 'waiting' ? logoPickup : logoDestination
    if (Math.hypot(player.x - target.x, player.z - target.z) > 1.8
      || segmentBlocked(player, target, blockers)) return false
    if (this.status === 'waiting') {
      this.status = 'carrying'
      this.nextSignal = now + 5
    } else {
      this.status = 'delivered'
      this.nextSignal = Infinity
    }
    return true
  }

  update(player: Point, now: number): SoundEvent | undefined {
    if (this.status !== 'carrying' || now < this.nextSignal) return
    this.lastSignal = now
    this.nextSignal = now + cargoIntervalMin + this.random() * (cargoIntervalMax - cargoIntervalMin)
    return createSoundEvent(player, 0.8, 'cargo', now)
  }
}
