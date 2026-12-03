import { EncounterDirector } from '../creatures/EncounterDirector'
import type { CreaturePose } from '../creatures/CreatureAI'
import { AudioEngine } from '../audio/AudioEngine'
import { Microphone } from '../audio/Microphone'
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
import { liveState } from './liveState'
import { areaAt } from '../world/Forest'
import { accessibleControlPanel } from '../world/Interactions'
import { walls } from '../world/Level'

import { invalidateNavigation } from '../creatures/Navigation'
import { MovingObjects } from '../world/MovingObjects'
import { DeliveryObjective, logoDestination, logoPickup } from '../world/DeliveryObjective'
import { DeliveryCloud } from '../rendering/DeliveryCloud'

/** Independent cooldown for microphone pulses (much shorter than manual). */
const MIC_PULSE_COOLDOWN = 0.15

export class GameEngine {
  /** One local investigation is allowed at a time. */
  private readonly encounters = new EncounterDirector(crypto.getRandomValues(new Uint32Array(1))[0]!)
  private readonly audio = new AudioEngine()
  private readonly delivery = new DeliveryObjective()
  private readonly cargo = new DeliveryCloud()
  private readonly mic: Microphone
  private readonly player: PlayerController
  private readonly rendering: EchoRenderer
  private readonly movingObjects: MovingObjects
  private readonly loop: GameLoop
  private readonly unsubscribe: () => void
  private clock = 0
  private lastNoise = 0
  private lastNoiseAt = -Infinity
  private nextTelemetry = 0
  private lastPulse = -Infinity
  private lastMicPulse = -Infinity
  private lastInteraction = -Infinity
  private playerEmitter: EmitterState
  private machineryLastEmit: number[] = []
  private lastWallsLength = walls.length
  private navDirty = false
  private lastNavInvalidate = -Infinity

  get poses(): readonly CreaturePose[] {
    return this.encounters.creatures.map((creature) => creature.pose)
  }

  constructor(canvas: HTMLCanvasElement) {


    this.mic = new Microphone({
      onPulse: (intensity) => {
        // Microphone pulse: own cadence, intensity from loudness.
        if (useSession.getState().mode !== 'playing' || this.clock - this.lastMicPulse < MIC_PULSE_COOLDOWN) return
        this.lastMicPulse = this.clock
        const event = createSoundEvent(this.player.camera.position, intensity, 'microphone', this.clock)
        this.publishEvent(event, true)
        useSession.getState().recordPulse()
      },
      onError: (reason) => {
        console.warn('Microphone unavailable:', reason)
        useSession.getState().setMicError(reason)
      },
    })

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

    this.movingObjects = new MovingObjects((event) => this.publishEvent(event, false))
    this.rendering.addWorldObject(this.movingObjects.group)
    this.rendering.addWorldObject(this.cargo.group)

    this.loop = new GameLoop((dt) => {
      this.clock += dt
      this.movingObjects.setListenerPosition(this.player.camera.position)
      this.movingObjects.update(dt, 0)
      this.player.update(dt)
      const signal = this.delivery.update(this.player.camera.position, this.clock)
      if (signal) this.publishEvent(signal, true)
      this.updatePlayerMovementEmitter()
      this.updateMachineryEmitters()

      // Simulate every creature.
      const playerPos = this.player.camera.position
      this.encounters.update(dt)
      const nearestThreat = Math.min(...this.encounters.creatures.filter((creature) => creature.responding).map((creature) =>
        Math.hypot(creature.pose.x - playerPos.x, creature.pose.z - playerPos.z)))
      this.audio.setThreatIntensity(Math.max(0, 1 - nearestThreat / 18))

      // Moving doors/gates toggle blocks in the live walls array; refresh the
      // creature navigation graph (debounced to at most once a second).
      if (walls.length !== this.lastWallsLength) {
        this.navDirty = true
        this.lastWallsLength = walls.length
      }
      if (this.navDirty && this.clock - this.lastNavInvalidate > 1) {
        this.lastNavInvalidate = this.clock
        this.navDirty = false
        invalidateNavigation()
      }

      // Publish the per-frame snapshot for the minimap.
      liveState.player = { x: playerPos.x, z: playerPos.z }
      liveState.heading = this.player.heading
      liveState.time = this.clock
      liveState.monsters = this.encounters.creatures.map((creature) => {
        const range = Math.hypot(creature.pose.x - playerPos.x, creature.pose.z - playerPos.z)
        return {
          x: creature.pose.x,
          z: creature.pose.z,
          threat: creature.responding ? Math.max(0, 1 - range / 16) : 0,
        }
      })

      if (this.clock >= this.nextTelemetry) {
        const session = useSession.getState()
        const noise = Math.max(0, this.lastNoise * (1 - (this.clock - this.lastNoiseAt) / 1.6))
        session.setAwareness(this.encounters.awareness, noise)
        const target = this.delivery.status === 'waiting' ? logoPickup : logoDestination
        const dx = target.x - playerPos.x
        const dz = target.z - playerPos.z
        const distance = Math.hypot(dx, dz)
        const relative = Math.atan2(dx, -dz) + this.player.heading
        const angle = Math.atan2(Math.sin(relative), Math.cos(relative))
        const direction = Math.abs(angle) < 0.45 ? 'ahead' : Math.abs(angle) > 2.5 ? 'behind' : angle > 0 ? 'right' : 'left'
        const mission = this.delivery.status === 'waiting'
          ? `Find the Kiro logo · ${Math.ceil(distance)} m ${direction} · E to pick up`
          : distance <= 1.8 ? 'Extraction dock · E to deliver Kiro'
            : `Carry Kiro to the forest clearing · ${Math.ceil(distance)} m ${direction} · Signal in ${Math.max(0, Math.ceil(this.delivery.nextSignal - this.clock))}s`
        session.setMission(mission)
        this.nextTelemetry = this.clock + 0.15
      }
      const area = areaAt(playerPos)
      const session = useSession.getState()
      if (area !== session.area) session.setArea(area)
    }, () => {
      this.rendering.update(this.clock, useSession.getState().reducedMotion, this.poses)
      this.cargo.update(this.player.camera, this.delivery.status, this.clock, this.delivery.nextSignal)
      this.rendering.draw()
    })

    this.unsubscribe = useSession.subscribe((state, previous) => {
      if (state.volume !== previous.volume) this.audio.setVolume(state.volume)
      if (state.micEnabled !== previous.micEnabled) {
        if (state.micEnabled) void this.mic.enable()
        else this.mic.disable()
      }
    })
  }

  resume(capturePointer = false) {
    const session = useSession.getState()
    this.audio.activate(session.volume)
    this.audio.resumeAmbience()
    session.setMode('playing')
    if (capturePointer) this.player.capturePointer()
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
    if (this.delivery.interact(this.player.camera.position, this.clock)) {
      this.lastInteraction = this.clock
      this.audio.sonar(0.35)
      if (this.delivery.status === 'delivered') {
        // Freeze the completed run and release every live input/audio source.
        this.loop.stop()
        this.player.pause()
        this.audio.silence()
        this.mic.disable()
        useSession.getState().setSettings({ micEnabled: false })
        useSession.getState().setMode('victory')
      }
      return
    }
    const origin = accessibleControlPanel(this.player.camera.position)
    if (!origin) return
    this.lastInteraction = this.clock
    const event = createSoundEvent(origin, 0.58, 'door', this.clock)
    this.publishEvent(event, false)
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
    this.movingObjects.hear(event)
    this.movingObjects.emit(event)
    this.rendering.emit(event, this.poses)
    this.cargo.onPulse(event, this.delivery.status)
    this.encounters.hear(event)
    if (event.source !== 'machinery') {
      this.lastNoise = event.intensity
      this.lastNoiseAt = this.clock
    }
    if (playSonar) {
      this.audio.sonar(event.intensity)
    }
  }

  dispose() {
    this.loop.stop()
    this.player.dispose()
    this.rendering.removeWorldObject(this.movingObjects.group)
    this.movingObjects.dispose()
    this.rendering.removeWorldObject(this.cargo.group)
    this.cargo.dispose()
    this.rendering.dispose()
    this.audio.dispose()
    this.mic.disable()
    this.unsubscribe()
  }
}
