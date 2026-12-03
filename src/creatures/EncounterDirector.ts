import type { SoundEvent } from '../audio/SoundEvent'
import { activeMonsterIndices } from '../world/Monsters'
import { CreatureAI } from './CreatureAI'

export class EncounterDirector {
  readonly creatures: CreatureAI[]

  constructor(runSeed = 0) {
    this.creatures = activeMonsterIndices.map((index) => new CreatureAI(index, runSeed))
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
      if (this.responder.hear(event) && event.source !== 'machinery') this.playerSignal = true
      return
    }
    if (this.time < this.releaseAt) return
    let best: CreatureAI | undefined
    let score = 0.075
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

  update(dt: number) {
    this.time += dt
    for (const creature of this.creatures) creature.update(dt)
    if (this.responder && !this.responder.responding) {
      this.responder = undefined
      this.playerSignal = false
      this.releaseAt = this.time + 3
    }
  }
}
