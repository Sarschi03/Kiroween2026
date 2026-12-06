import type { SoundEvent } from '../audio/SoundEvent'
import { monsterPlacements } from '../world/Monsters'
import { segmentBlocked } from '../player/Collision'
import { occluders, type Point } from '../world/Level'
import { CreatureAI } from './CreatureAI'

export const creatureSpacing = 3.2

export class EncounterDirector {
  readonly creatures: CreatureAI[]

  constructor(runSeed = 0) {
    this.creatures = monsterPlacements.map((_, index) => new CreatureAI(index, runSeed))
  }
  private responder: CreatureAI | undefined
  private playerSignal = false
  private releaseAt = -Infinity
  private time = 0
  private previousPlayer: Point | undefined

  get awareness(): 'Undetected' | 'Sound investigated' | 'Pursuit' | 'Searching' {
    if (!this.responder?.responding || !this.playerSignal) return 'Undetected'
    if (this.responder.state === 'chase') return 'Pursuit'
    return this.responder.state === 'search' ? 'Searching' : 'Sound investigated'
  }

  hear(event: SoundEvent) {
    if (this.responder?.responding) {
      if (this.responder.hear(event)) {
        if (event.source !== 'machinery') this.playerSignal = true
        return
      }
      if (event.source !== 'terminal') return
      // An existing, distant investigation cannot swallow the terminal alarm.
      const former = this.responder
      const nearer = this.creatures.filter((creature) => creature !== former)
        .sort((a, b) => b.audibility(event) - a.audibility(event))[0]
      if (nearer?.hear(event)) {
        former.disengage()
        this.responder = nearer
        this.playerSignal = true
      }
      return
    }
    if (this.time < this.releaseAt && event.source !== 'terminal') return
    let best: CreatureAI | undefined
    let score = 0.12
    for (const creature of this.creatures) {
      const audible = creature.audibility(event)
      if (audible > score) {
        best = creature
        score = audible
      }
    }
    if (best?.hear(event)) {
      this.responder = best
      this.playerSignal = event.source !== 'machinery'
    }
  }

  private canReach(creature: CreatureAI, player: Point, range: number = creature.profile.reach) {
    const { x, z } = creature.pose
    return Math.hypot(x - player.x, z - player.z) <= range
      && !segmentBlocked({ x, y: 0.75, z }, player, occluders)
  }

  update(dt: number, escaping = false, player?: Point): CreatureAI | undefined {
    this.time += dt
    if (player) {
      if (!this.responder?.responding || !this.canReach(this.responder, player, 8)) {
        const nearby = this.creatures.filter((creature) => this.canReach(creature, player, 4.5))
          .sort((a, b) => Math.hypot(a.pose.x - player.x, a.pose.z - player.z)
            - Math.hypot(b.pose.x - player.x, b.pose.z - player.z))[0]
        if (nearby && nearby !== this.responder) {
          this.responder?.disengage()
          this.responder = nearby
        }
      }
      const responder = this.responder
      if (responder && this.canReach(responder, player, responder.state === 'chase' ? 8 : 4.5)) {
        responder.pursueVisiblePlayer(player)
        this.playerSignal = true
      }
    }
    let hit: CreatureAI | undefined
    for (const creature of this.creatures) {
      // Proximity contact works even for a quiet player and an idle hunter.
      if (player && this.canReach(creature, player)) creature.beginStrike(player)
      if (player) {
        const previous = this.previousPlayer ?? player
        const dx = player.x - previous.x
        const dz = player.z - previous.z
        const lengthSquared = dx * dx + dz * dz
        const along = lengthSquared ? ((creature.pose.x - previous.x) * dx
          + (creature.pose.z - previous.z) * dz) / lengthSquared : 0
        const t = Math.max(0, Math.min(1, along))
        const contact = { x: previous.x + t * dx, y: player.y, z: previous.z + t * dz }
        if (this.canReach(creature, contact, 0.6) && creature.consumeBodyContact(player)) hit ??= creature
      }
      creature.update(dt, undefined, 0, escaping, (next) => this.creatures.every((other) =>
        other === creature || Math.hypot(next.x - other.pose.x, next.z - other.pose.z) >= creatureSpacing))
      if (creature.consumeStrikeContact() && player && this.canReach(creature, player)
        && creature.facesTarget(player)) hit ??= creature
    }
    this.previousPlayer = player ? { ...player } : undefined
    if (this.responder && !this.responder.responding) {
      this.responder = undefined
      this.playerSignal = false
      this.releaseAt = this.time + 3
    }
    return hit
  }
}
