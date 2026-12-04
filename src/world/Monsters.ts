import type { GroundPoint } from './Level'

export type MonsterKind = 'brute' | 'crawler' | 'stalker' | 'spider' | 'maw' | 'wraith' | 'hopper' | 'shellback'

export type MonsterPlacement = GroundPoint & {
  kind: MonsterKind
  yaw: number
  seed: number
  patrol?: readonly GroundPoint[]
}

// The training room and first stretch of corridor are quiet.
// Each hunter has a home in a separate wing or part of the forest.
export const monsterPlacements: readonly MonsterPlacement[] = [
  { kind: 'brute', x: -8.2, z: -6, yaw: 1.2, seed: 5011, patrol: [{ x: -9.3, z: -9 }, { x: -5, z: -8.5 }, { x: -5.5, z: -4.5 }] },
  { kind: 'crawler', x: 0, z: -15, yaw: Math.PI, seed: 8724, patrol: [{ x: 0, z: -19.5 }, { x: 2, z: -18 }, { x: 0, z: -13.6 }] },
  { kind: 'hopper', x: 1, z: -24.5, yaw: 0, seed: 7894, patrol: [{ x: 2, z: -25.8 }, { x: -3, z: -24.2 }, { x: -5, z: -25.5 }] },
  { kind: 'stalker', x: 33.6, z: -12.6, yaw: -0.8, seed: 4392, patrol: [{ x: 32, z: -9 }, { x: 33, z: -14.5 }, { x: 34.8, z: -7.6 }] },
  { kind: 'spider', x: 25.32, z: -17.32, yaw: 0.26, seed: 9121, patrol: [{ x: 22.32, z: -17.02 }, { x: 26.32, z: -17.82 }, { x: 29.32, z: -17.32 }] },
]
