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
    kind: 'spider',
    pack,
    x: x + member.x,
    z: z + member.z,
    yaw: member.yaw,
    seed: seed + index,
  }))
}

export const monsterPlacements: readonly MonsterPlacement[] = [
  { kind: 'brute', x: 1.18, z: -0.35, yaw: -0.28, seed: 5011 },
  { kind: 'crawler', x: 15.35, z: -9.48, yaw: -Math.PI / 2 - 0.25, seed: 8723 },
  { kind: 'stalker', x: 33.6, z: -12.6, yaw: -0.8, seed: 4391 },
  ...spiderPack('facility', -1.12, 0.53, 7460),
  ...spiderPack('north-trail', 26, -17.8, 9120),
  { kind: 'maw', x: 21.8, z: -15.7, yaw: -1.05, seed: 8014 },
  { kind: 'wraith', x: 26.5, z: -0.04, yaw: -0.33, seed: 8815 },
  { kind: 'hopper', x: 35.8, z: -5.4, yaw: -1.12, seed: 7893 },
  { kind: 'shellback', x: 31.8, z: -9.05, yaw: -0.7, seed: 8422 },
]
