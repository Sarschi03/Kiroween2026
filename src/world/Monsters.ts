import type { GroundPoint } from './Level'

export type MonsterKind = 'brute' | 'crawler' | 'stalker' | 'spider' | 'maw' | 'wraith' | 'hopper' | 'shellback'

export type MonsterPlacement = GroundPoint & {
  kind: MonsterKind
  yaw: number
  seed: number
  pack?: string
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
  }))
}

// The training room and first stretch of corridor are quiet.
// Each hunter has a home in a separate wing or part of the forest.
export const monsterPlacements: readonly MonsterPlacement[] = [
  { kind: 'brute', x: -8.2, z: -6, yaw: 1.2, seed: 5011 },
  { kind: 'crawler', x: 0, z: -15, yaw: Math.PI, seed: 8724 },
  { kind: 'shellback', x: -7.2, z: -18.2, yaw: 0.5, seed: 8423 },
  { kind: 'wraith', x: 5.1, z: -6.2, yaw: -1.5, seed: 8816 },
  { kind: 'hopper', x: 4.1, z: -18.2, yaw: 0, seed: 7894 },
  { kind: 'stalker', x: 33.6, z: -12.6, yaw: -0.8, seed: 4392 },
  ...spiderPack('north-trail', 26, -17.8, 9121),
  { kind: 'maw', x: 24, z: -2.6, yaw: -1.05, seed: 8014 },
  { kind: 'shellback', x: 38.8, z: -7, yaw: -0.7, seed: 8422 },
]

export const activeMonsterIndices: readonly number[] = monsterPlacements.map((_, index) => index)
