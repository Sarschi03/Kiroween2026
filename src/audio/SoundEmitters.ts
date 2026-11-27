import type { Point } from '../world/Level'

export type MovementProfile = {
  readonly type: 'stationary' | 'crouch' | 'walk' | 'sprint'
  readonly speed: number
}

export type EmitterState = {
  position: Point
  accumulatedDistance: number
  lastEmitTime: number
}

const footstepThresholds = {
  crouch: 1.4,
  walk: 0.95,
  sprint: 0.75,
} as const

const footstepIntensities = {
  crouch: 0.18,
  walk: 0.30,
  sprint: 0.52,
} as const

export function updateEmitter(
  state: EmitterState,
  newPosition: Point,
  profile: MovementProfile,
  currentTime: number,
): { state: EmitterState; shouldEmit: boolean; intensity: number } {
  if (profile.type === 'stationary') {
    return {
      state: { ...state, position: { ...newPosition } },
      shouldEmit: false,
      intensity: 0,
    }
  }

  const dx = newPosition.x - state.position.x
  const dz = newPosition.z - state.position.z
  const horizontalDistance = Math.sqrt(dx * dx + dz * dz)
  const newAccumulated = state.accumulatedDistance + horizontalDistance
  const threshold = footstepThresholds[profile.type]

  if (newAccumulated >= threshold) {
    return {
      state: {
        position: { ...newPosition },
        accumulatedDistance: 0,
        lastEmitTime: currentTime,
      },
      shouldEmit: true,
      intensity: footstepIntensities[profile.type],
    }
  }

  return {
    state: {
      position: { ...newPosition },
      accumulatedDistance: newAccumulated,
      lastEmitTime: state.lastEmitTime,
    },
    shouldEmit: false,
    intensity: 0,
  }
}

export function createEmitterState(position: Point): EmitterState {
  return {
    position: { ...position },
    accumulatedDistance: 0,
    lastEmitTime: -Infinity,
  }
}

export type MachineryEmitter = {
  readonly position: Point
  readonly intensity: number
  readonly period: number
}

export function shouldMachineryEmit(emitter: MachineryEmitter, currentTime: number, lastEmitTime: number): boolean {
  if (lastEmitTime < 0) {
    return currentTime >= emitter.period
  }
  return currentTime >= lastEmitTime + emitter.period
}

export const machineryEmitters: readonly MachineryEmitter[] = [
  { position: { x: -1.90, y: 1.15, z: 1.4 }, intensity: 0.35, period: 4.2 },
]
