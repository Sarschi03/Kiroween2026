import { MathUtils, PerspectiveCamera } from 'three'
import { moveWithCollision } from './Collision'
import { spawn, walls } from '../world/Level'

const movementKeys = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
  'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'KeyC', 'Space',
])

export class PlayerController {
  readonly camera = new PerspectiveCamera(72, 1, 0.04, 36)
  private readonly keys = new Set<string>()
  private readonly listeners = new AbortController()
  private yaw = 0
  private pitch = 0
  private unlockedCursor: { x: number; y: number } | undefined

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly enabled: () => boolean,
    private readonly sensitivity: () => number,
    private readonly onPulse: () => void,
    private readonly onPause: () => void,
    private readonly onInteract?: () => void,
  ) {
    this.camera.position.set(spawn.x, spawn.y, spawn.z)
    this.camera.rotation.order = 'YXZ'
    const options = { signal: this.listeners.signal }
    window.addEventListener('keydown', this.keydown, options)
    window.addEventListener('keyup', (event) => this.keys.delete(event.code), options)
    window.addEventListener('blur', this.clear, options)
    document.addEventListener('mousemove', this.mousemove, options)
    document.addEventListener('pointerlockchange', this.lockchange, options)
    canvas.addEventListener('click', this.capturePointer, options)
    canvas.addEventListener('mouseleave', this.resetCursor, options)
  }

  update(dt: number) {
    const forward = Number(this.keys.has('KeyW')) - Number(this.keys.has('KeyS'))
    const strafe = Number(this.keys.has('KeyD')) - Number(this.keys.has('KeyA'))
    const turn = Number(this.keys.has('ArrowLeft')) - Number(this.keys.has('ArrowRight'))
    // No vertical look — movement is horizontal-only.
    this.look(turn * dt * 1.75, 0)

    const gait = this.movementGait
    const distance = dt * (gait === 'crouch' ? 1.25 : gait === 'sprint' ? 4.7 : 2.8) / Math.max(1, Math.hypot(forward, strafe))
    const cos = Math.cos(this.yaw)
    const sin = Math.sin(this.yaw)
    const pos = this.camera.position
    const next = moveWithCollision(pos, {
      x: (strafe * cos - forward * sin) * distance,
      z: (-strafe * sin - forward * cos) * distance,
    }, 0.27, walls)
    pos.set(next.x, MathUtils.damp(pos.y, gait === 'crouch' ? 1.05 : spawn.y, 13, dt), next.z)
  }

  get heading() {
    return this.yaw
  }

  get movementGait(): 'crouch' | 'sprint' | 'walk' {
    if (this.keys.has('KeyC') || this.keys.has('ControlLeft') || this.keys.has('ControlRight')) return 'crouch'
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 'sprint' : 'walk'
  }

  private readonly keydown = (event: KeyboardEvent) => {
    if (!this.enabled() || event.target instanceof HTMLInputElement) return
    if (event.code === 'Escape' || event.code === 'KeyP') {
      this.onPause()
      return
    }
    if (event.code === 'KeyE') {
      if (!event.repeat) this.onInteract?.()
      return
    }
    if (!movementKeys.has(event.code)) return
    event.preventDefault()
    this.keys.add(event.code)
    if (event.code === 'Space' && !event.repeat) this.onPulse()
  }

  private look(yaw: number, pitch: number) {
    this.yaw += yaw
    this.pitch = MathUtils.clamp(this.pitch + pitch, -1.48, 1.48)
    this.camera.rotation.set(this.pitch, this.yaw, 0)
  }

  private readonly mousemove = (event: MouseEvent) => {
    if (!this.enabled()) return
    const scale = this.sensitivity() * 0.002
    if (document.pointerLockElement === this.canvas) {
      // Horizontal look only — the view rotates around the player,
      // never up or down.
      this.look(-event.movementX * scale, 0)
    } else if (!document.pointerLockElement && event.target === this.canvas) {
      const previous = this.unlockedCursor
      this.unlockedCursor = { x: event.clientX, y: event.clientY }
      if (previous) this.look((previous.x - event.clientX) * scale, 0)
    }
  }

  readonly capturePointer = () => {
    if (!this.enabled() || document.pointerLockElement === this.canvas) return
    try {
      const request: Promise<void> | void = this.canvas.requestPointerLock()
      request?.catch(() => {})
    } catch {
      // Mouse movement on the canvas and the arrow keys also work without pointer lock.
    }
  }

  private hadPointer = false

  private readonly lockchange = () => {
    this.resetCursor()
    const locked = document.pointerLockElement === this.canvas
    if (this.hadPointer && !locked && this.enabled()) this.onPause()
    this.hadPointer = locked
  }

  private readonly resetCursor = () => { this.unlockedCursor = undefined }

  private readonly clear = () => {
    this.keys.clear()
    this.resetCursor()
  }

  pause() {
    this.clear()
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
  }

  dispose() {
    this.listeners.abort()
    this.pause()
  }
}
