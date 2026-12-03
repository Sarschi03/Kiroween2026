import type { SoundEvent } from '../audio/SoundEvent'
import { activeMonsterIndices } from '../world/Monsters'
import { CreatureAI } from './CreatureAI'

export class EncounterDirector {
  readonly creatures = activeMonsterIndices.map((index) => new CreatureAI(index))
  private responder: CreatureAI | undefined
  private releaseAt = -Infinity
  private time = 0

  get awareness(): 'Undetected' | 'Sound investigated' | 'Pursuit' | 'Searching' {
    if (!this.responder?.responding) return 'Undetected'
    if (this.responder.state === 'chase') return 'Pursuit'
    return this.responder.state === 'search' ? 'Searching' : 'Sound investigated'
  }

  hear(event: SoundEvent) {
    if (this.responder?.responding) {
      this.responder.hear(event)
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
    if (best?.hear(event)) this.responder = best
  }

  update(dt: number) {
    this.time += dt
    for (const creature of this.creatures) creature.update(dt)
    if (this.responder && !this.responder.responding) {
      this.responder = undefined
      this.releaseAt = this.time + 3
    }
  }
}
