import type { GroundPoint } from '../world/Level'

// The minimap reads simulation positions without re-rendering the HUD every frame.
export const liveState: { player: GroundPoint; heading: number; objective?: GroundPoint } = {
  player: { x: 0, z: 0 },
  heading: 0,
}
