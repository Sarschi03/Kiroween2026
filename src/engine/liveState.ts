import type { GroundPoint } from '../world/Level'

/**
 * Per-frame simulation snapshot shared with low-frequency UI (the minimap).
 * Plain mutable module state — deliberately outside React so the game loop
 * never triggers renders. The minimap polls it from its own rAF.
 */
export interface LiveMonster {
  x: number
  z: number
  /** 0–1: how close/aware this creature is right now (for red intensity). */
  threat: number
}

export const liveState: {
  player: GroundPoint
  heading: number
  monsters: LiveMonster[]
  /** Monotonic clock so the minimap can animate without React. */
  time: number
} = {
  player: { x: 0, z: 0 },
  heading: 0,
  monsters: [],
  time: 0,
}
