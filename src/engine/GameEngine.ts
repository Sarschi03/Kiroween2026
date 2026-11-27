import { CreatureAI } from '../creatures/CreatureAI'
import { AudioEngine } from '../audio/AudioEngine'
import { createSoundEvent, type SoundEvent } from '../audio/SoundEvent'
import {
  createEmitterState,
  machineryEmitters,
  shouldMachineryEmit,
  updateEmitter,
  type EmitterState,
  type MovementProfile,
} from '../audio/SoundEmitters'
import { PlayerController } from '../player/PlayerController'
import { EchoRenderer } from '../rendering/EchoRenderer'
import { useSession } from '../store/session'
import { GameLoop } from './GameLoop'
import { areaAt } from '../world/Forest'
import { accessibleControlPanel } from '../world/Interactions'

export class GameEngine {
  private readonly creatures = new CreatureAI()
  private readonly audio = new AudioEngine()
  private readonly player: PlayerController
  private readonly rendering: EchoRenderer
  private readonly loop: GameLoop
  private readonly unsubscribe: () => void
  private clock = 0
  private lastPulse = -Infinity
  private lastInteraction = -Infinity
  private playerEmitter: EmitterState
  private machineryLastEmit: number[] = []

  constructor(canvas: HTMLCanvasElement) {
    this.player = new PlayerController(
      canvas,
      () => useSession.getState().mode === 'playing',
      () => useSession.getState().sensitivity,
      () => this.emitManualPulse(),
      () => this.pause(),
      () => this.interact(),
    )
    this.playerEmitter = createEmitterState(this.player.camera.position)
    this.machineryLastEmit = machineryEmitters.map(() => -Infinity)

    try {
      this.rendering = new EchoRenderer(canvas, this.player.camera)
    } catch (error) {
      this.player.dispose()
      throw error
    }
    this.loop = new GameLoop((dt) => {
      this.clock += dt
      this.player.update(dt)
      this.updatePlayerMovementEmitter()
      this.updateMachineryEmitters()
      this.creatures.update(dt, this.player.camera.position)
      const area = areaAt(this.player.camera.position)
      const session = useSession.getState()
      if (area !== session.area) session.setArea(area)
    }, () => {
      this.rendering.update(this.clock, useSession.getState().reducedMotion, this.creatures.pose)
      this.rendering.draw()
    })
    this.unsubscribe = useSession.subscribe((state, previous) => {
      if (state.volume !== previous.volume) this.audio.setVolume(state.volume)
    })
  }

  resume() {
    const session = useSession.getState()
    this.audio.activate(session.volume)
    session.setMode('playing')
    this.loop.start()
  }

  pause() {
    useSession.getState().setMode('paused')
    this.player.pause()
    this.loop.stop()
    this.audio.silence()
  }

  private emitManualPulse() {
    if (this.clock - this.lastPulse < 0.48) return
    this.lastPulse = this.clock
    const event = createSoundEvent(this.player.camera.position, 0.92, 'manual', this.clock)
    this.publishEvent(event, true)
    useSession.getState().recordPulse()
  }

  private updatePlayerMovementEmitter() {
    const profile = this.getPlayerMovementProfile()
    const result = updateEmitter(
      this.playerEmitter,
      this.player.camera.position,
      profile,
      this.clock,
    )
    this.playerEmitter = result.state

    if (result.shouldEmit) {
      const source = profile.type === 'sprint' ? 'sprint' : profile.type === 'crouch' ? 'crouch' : 'footstep'
      const { x, z } = this.player.camera.position
      const event = createSoundEvent({ x, y: 0.12, z }, result.intensity, source, this.clock)
      this.publishEvent(event, false)
    }
  }

  private getPlayerMovementProfile(): MovementProfile {
    const type = this.player.movementGait
    const { x, z } = this.player.camera.position
    const moving = Math.hypot(x - this.playerEmitter.position.x, z - this.playerEmitter.position.z) > 0.001
    if (!moving) return { type: 'stationary', speed: 0 }
    const speed = type === 'crouch' ? 1.25 : type === 'sprint' ? 4.7 : 2.8
    return { type, speed }
  }

  private interact() {
    if (this.clock - this.lastInteraction < 0.6) return
    const origin = accessibleControlPanel(this.player.camera.position)
    if (!origin) return
    this.lastInteraction = this.clock
    this.publishEvent(createSoundEvent(origin, 0.58, 'door', this.clock), false)
  }

  private updateMachineryEmitters() {
    machineryEmitters.forEach((emitter, index) => {
      const lastEmit = this.machineryLastEmit[index]
      if (lastEmit !== undefined && shouldMachineryEmit(emitter, this.clock, lastEmit)) {
        const event = createSoundEvent(emitter.position, emitter.intensity, 'machinery', this.clock)
        this.publishEvent(event, false)
        this.machineryLastEmit[index] = this.clock
      }
    })
  }

  private publishEvent(event: SoundEvent, playSonar: boolean) {
    this.rendering.emit(event)
    if (playSonar) {
      this.audio.sonar(event.intensity)
    }
  }

  dispose() {
    this.loop.stop()
    this.player.dispose()
    this.rendering.dispose()
    this.audio.dispose()
    this.unsubscribe()
  }
}
