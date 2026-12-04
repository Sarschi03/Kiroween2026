import { EncounterDirector } from '../creatures/EncounterDirector'
import type { CreaturePose } from '../creatures/CreatureAI'
import { AudioEngine } from '../audio/AudioEngine'
import { VoiceScan } from '../audio/VoiceScan'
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
import { emergencyExit, Objectives, safeOpening, withinReach } from '../world/Objectives'
import { walls } from '../world/Level'

import { invalidateNavigation } from '../creatures/Navigation'
import { MovingObjects } from '../world/MovingObjects'
import { DeliveryObjective, logoDestination, logoPickup } from '../world/DeliveryObjective'
import { DeliveryCloud } from '../rendering/DeliveryCloud'

export class GameEngine {
  /** One local investigation is allowed at a time. */
  private readonly encounters = new EncounterDirector(crypto.getRandomValues(new Uint32Array(1))[0]!)
  private readonly audio = new AudioEngine()
  private readonly objectives = new Objectives()
  private readonly voice = new VoiceScan()
  private voiceVisible = false
  private nextVoiceScan = 0
  private nextVoiceNoise = 0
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
  private lastNoiseAt = 0
  private nextTelemetry = 0
  private lastPulse = -Infinity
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
      sensitivity: () => useSession.getState().micSensitivity,
      onLevel: (status, level) => useSession.getState().setMicReading(status, level),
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
      this.objectives.update(this.clock)
      this.movingObjects.setListenerPosition(this.player.camera.position)
      this.movingObjects.update(dt, 0)
      this.player.update(dt)
      this.updateVoice()
      const signal = this.delivery.update(this.player.camera.position, this.clock)
      if (signal) this.publishEvent(signal, true)
      this.updatePlayerMovementEmitter()
      this.updateMachineryEmitters()

      // Simulate every creature.
      const playerPos = this.player.camera.position
      const escaping = this.objectives.phase === 'escape' || this.objectives.phase === 'powering'
      const attacker = this.encounters.update(dt, escaping, this.clock >= safeOpening ? playerPos : undefined)
      if (attacker && this.objectives.takeHit(attacker.profile.damage, this.clock)) {
        useSession.getState().setHealth(this.objectives.health)
        if (this.objectives.phase === 'dead') {
          this.finish('dead')
          return
        }
      }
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
      liveState.objective = this.objectives.phase === 'retrieval'
        ? this.delivery.status === 'waiting' ? logoPickup : logoDestination : emergencyExit

      if (this.clock >= this.nextTelemetry) {
        const session = useSession.getState()
        const noise = Math.max(this.mic.intensity, this.emittedNoise())
        session.setAwareness(this.encounters.awareness, noise)
        session.setMission(this.missionText())
        this.nextTelemetry = this.clock + 0.10
      }
      const area = areaAt(playerPos)
      const session = useSession.getState()
      if (area !== session.area) session.setArea(area)
    }, () => {
      this.rendering.update(this.clock, useSession.getState().reducedMotion, this.poses)
      this.cargo.update(this.player.camera, this.delivery.status, this.clock, this.delivery.lastSignal, this.objectives.phase)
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
    if (session.micEnabled) void this.mic.enable()
    if (capturePointer) this.player.capturePointer()
    this.loop.start()
  }

  pause() {
    useSession.getState().setMode('paused')
    this.clearVoice()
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
    const player = this.player.camera.position
    if (this.objectives.inspectExit(player)) {
      this.lastInteraction = this.clock
      if (this.objectives.phase === 'victory') this.finish('victory')
      return
    }
    if (this.objectives.phase === 'retrieval' && this.delivery.interact(player, this.clock)) {
      this.lastInteraction = this.clock
      if (this.objectives.restorePower(this.delivery.status, this.clock)) {
        const event = createSoundEvent(logoDestination, 1, 'terminal', this.clock)
        this.publishEvent(event, true)
      } else {
        this.audio.sonar(0.35)
      }
      return
    }
    const origin = accessibleControlPanel(this.player.camera.position)
    if (!origin) return
    this.lastInteraction = this.clock
    const event = createSoundEvent(origin, 0.58, 'door', this.clock)
    this.publishEvent(event, false)
  }

  private missionText() {
    const { phase, powerReadyAt } = this.objectives
    if (phase === 'awakening') return 'Awakening - Find the emergency exit'
    if (phase === 'powering') return `Emergency systems restoring - Exit unlocks in ${Math.ceil(powerReadyAt - this.clock)}s`
    const carrying = this.delivery.status === 'carrying'
    const target = phase === 'retrieval' ? carrying ? logoDestination : logoPickup : emergencyExit
    const player = this.player.camera.position
    const dx = target.x - player.x
    const dz = target.z - player.z
    const distance = Math.ceil(Math.hypot(dx, dz))
    const relative = Math.atan2(dx, -dz) + this.player.heading
    const angle = Math.atan2(Math.sin(relative), Math.cos(relative))
    const direction = Math.abs(angle) < 0.45 ? 'ahead' : Math.abs(angle) > 2.5 ? 'behind' : angle > 0 ? 'right' : 'left'
    if (phase === 'discovery') return withinReach(player, target)
      ? 'Emergency exit - Press E to inspect' : `Find the emergency exit - ${distance} m ${direction}`
    if (phase === 'escape') return withinReach(player, target)
      ? 'Exit unlocked - Press E to escape' : `Escape through the emergency hatch - ${distance} m ${direction}`
    if (carrying) return withinReach(player, target)
      ? 'Power terminal - Press E to install the KIRO Core'
      : `Carry the KIRO Core to the forest terminal (yellow square) - ${distance} m ${direction}`
    return withinReach(player, target)
      ? 'Exit has no power - Press E to take the KIRO Core'
      : `Exit has no power - Find the KIRO Core in the west labs - ${distance} m ${direction}`
  }

  private finish(mode: 'victory' | 'dead') {
    const session = useSession.getState()
    session.setStats({ seconds: Math.floor(this.clock), scans: session.pulseCount,
      hits: this.objectives.hits, health: this.objectives.health })
    session.setMode(mode)
    this.loop.stop()
    this.player.pause()
    this.clearVoice()
    this.mic.disable()
    session.setSettings({ micEnabled: false })
    this.audio.silence()
  }

  private clearVoice() {
    this.voice.reset()
    this.voiceVisible = false
    this.nextVoiceScan = 0
    this.rendering.setVoice()
  }

  private updateVoice() {
    const { held, pulse } = this.voice.update(this.mic.intensity, this.clock)
    const player = this.player.camera.position
    if (pulse) {
      this.publishEvent(createSoundEvent(player, pulse, 'microphone', this.clock), false)
      useSession.getState().recordPulse()
    }
    if (!held) {
      if (this.voiceVisible) this.clearVoice()
      return
    }
    if (this.clock >= this.nextVoiceScan) {
      this.rendering.setVoice(createSoundEvent(player, held, 'microphone', this.clock), this.poses)
      this.nextVoiceScan = this.clock + 0.18
      this.voiceVisible = true
    }
    if (this.clock >= this.nextVoiceNoise) {
      this.publishEvent(createSoundEvent(player, held, 'microphone', this.clock), false, false)
      this.nextVoiceNoise = this.clock + 1.15
    }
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

  private emittedNoise() {
    return Math.max(0, this.lastNoise * (1 - (this.clock - this.lastNoiseAt) / 1.1))
  }

  private publishEvent(event: SoundEvent, playSonar: boolean, renderPulse = true) {
    this.movingObjects.hear(event)
    if (renderPulse) {
      this.movingObjects.emit(event)
      this.rendering.emit(event, this.poses)
      if (this.objectives.phase === 'retrieval') this.cargo.onPulse(event, this.delivery.status)
    }
    if (this.clock >= safeOpening || event.source === 'terminal') this.encounters.hear(event)
    if (event.source !== 'machinery' && event.source !== 'microphone' && event.intensity >= this.emittedNoise()) {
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
