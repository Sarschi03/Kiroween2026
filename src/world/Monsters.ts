import type { GroundPoint } from './Level'

export type MonsterKind = 'brute' | 'crawler' | 'stalker' | 'spider' | 'maw' | 'wraith' | 'hopper' | 'shellback'

export type MonsterPlacement = GroundPoint & {
  kind: MonsterKind
  yaw: number
  seed: number
  pack?: string
  patrol?: readonly GroundPoint[]
}

function spiderPack(pack: string, x: number, z: number, seed: number): MonsterPlacement[] {
  return [
    { x: -0.68, z: 0.48, yaw: 0.26 },
    { x: 0.65, z: 0.52, yaw: -0.18 },
    { x: -0.76, z: -0.94, yaw: 0.41 },
    { x: 0.66, z: -0.84, yaw: -0.48 },
  ].map((member, index) => ({
    kind: 'spider', pack, x: x + member.x, z: z + member.z,
    yaw: member.yaw, seed: seed + index,
    patrol: [
      { x: 23 + member.x, z: -17.5 + member.z },
      { x: 27 + member.x, z: -18.3 + member.z },
      { x: 30 + member.x, z: -17.8 + member.z },
    ],
  }))
}

// The training room and first stretch of corridor are quiet.
// Each hunter has a home in a separate wing or part of the forest.
export const monsterPlacements: readonly MonsterPlacement[] = [
  { kind: 'brute', x: -8.2, z: -6, yaw: 1.2, seed: 5011, patrol: [{ x: -9.3, z: -9 }, { x: -5, z: -8.5 }, { x: -5.5, z: -4.5 }] },
  { kind: 'crawler', x: 0, z: -15, yaw: Math.PI, seed: 8724, patrol: [{ x: 0, z: -19.5 }, { x: 2, z: -18 }, { x: 0, z: -13.6 }] },
  { kind: 'shellback', x: -7.2, z: -18.2, yaw: 0.5, seed: 8423, patrol: [{ x: -7.5, z: -20.3 }, { x: -4.5, z: -19.5 }, { x: -5.3, z: -14.5 }] },
  { kind: 'wraith', x: 5.1, z: -6.2, yaw: -1.5, seed: 8816, patrol: [{ x: 4.5, z: -3.8 }, { x: 6, z: -7.7 }, { x: 4.5, z: -8.5 }] },
  { kind: 'hopper', x: 4.1, z: -18.2, yaw: 0, seed: 7894, patrol: [{ x: 2.4, z: -17.4 }, { x: 5.5, z: -20 }, { x: 5.5, z: -16.3 }] },
  { kind: 'stalker', x: 33.6, z: -12.6, yaw: -0.8, seed: 4392, patrol: [{ x: 32, z: -9 }, { x: 33, z: -14.5 }, { x: 34.8, z: -7.6 }] },
  ...spiderPack('north-trail', 26, -17.8, 9121),
  { kind: 'maw', x: 24, z: -2.6, yaw: -1.05, seed: 8014, patrol: [{ x: 21, z: -4 }, { x: 27, z: -1 }, { x: 30.5, z: -2.5 }] },
  { kind: 'shellback', x: 38.8, z: -7, yaw: -0.7, seed: 8422, patrol: [{ x: 37, z: -5 }, { x: 39, z: -11 }, { x: 35.5, z: -6 }] },
]

export const activeMonsterIndices: readonly number[] = monsterPlacements.map((_, index) => index)
