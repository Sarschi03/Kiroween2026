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

  private attackerAt(player: Point) {
    const creature = this.responder
    if (!creature || !this.playerSignal || !creature.responding) return
    const { x, z } = creature.pose
    if (Math.hypot(x - player.x, z - player.z) > creature.profile.reach) return
    if (!segmentBlocked({ x, y: 0.75, z }, player, occluders)) return creature
  }

  update(dt: number, escaping = false, player?: Point): CreatureAI | undefined {
    const nearby = player && this.attackerAt(player)
    if (nearby && player) nearby.beginStrike(player)
    this.time += dt
    for (const creature of this.creatures) {
      creature.update(dt, undefined, 0, escaping, (next) => this.creatures.every((other) =>
        other === creature || Math.hypot(next.x - other.pose.x, next.z - other.pose.z) >= creatureSpacing))
    }
    // Check reach, facing and cover again at contact. A missed swing is spent.
    const striker = this.responder
    const hit = striker?.consumeStrikeContact() && player && striker === this.attackerAt(player)
      && striker.facesTarget(player) ? striker : undefined
    if (this.responder && !this.responder.responding) {
      this.responder = undefined
      this.playerSignal = false
      this.releaseAt = this.time + 3
    }
    return hit
  }
}
