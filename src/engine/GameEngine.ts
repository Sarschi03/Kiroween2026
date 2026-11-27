import { CreatureAI } from '../creatures/CreatureAI'
import { AudioEngine } from '../audio/AudioEngine'
import { createSoundEvent } from '../audio/SoundEvent'
import { PlayerController } from '../player/PlayerController'
import { EchoRenderer } from '../rendering/EchoRenderer'
import { useSession } from '../store/session'
import { GameLoop } from './GameLoop'
import { areaAt } from '../world/Forest'

export class GameEngine {
  private readonly creatures = new CreatureAI()
  private readonly audio = new AudioEngine()
  private readonly player: PlayerController
  private readonly rendering: EchoRenderer
  private readonly loop: GameLoop
  private readonly unsubscribe: () => void
  private clock = 0
  private lastPulse = -Infinity

  constructor(canvas: HTMLCanvasElement) {
    this.player = new PlayerController(
      canvas,
      () => useSession.getState().mode === 'playing',
      () => useSession.getState().sensitivity,
      () => this.emit(),
      () => this.pause(),
    )
    try {
      this.rendering = new EchoRenderer(canvas, this.player.camera)
    } catch (error) {
      this.player.dispose()
      throw error
    }
    this.loop = new GameLoop((dt) => {
      this.clock += dt
      this.player.update(dt)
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

  private emit() {
    if (this.clock - this.lastPulse < 0.48) return
    this.lastPulse = this.clock
    const event = createSoundEvent(this.player.camera.position, 0.92, 'manual', this.clock)
    this.rendering.emit(event)
    this.audio.sonar(event.intensity)
    useSession.getState().recordPulse()
  }

  dispose() {
    this.loop.stop()
    this.player.dispose()
    this.rendering.dispose()
    this.audio.dispose()
    this.unsubscribe()
  }
}
