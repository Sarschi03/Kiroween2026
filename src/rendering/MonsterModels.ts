import { BufferAttribute, BufferGeometry, CylinderGeometry, Mesh, MeshBasicMaterial, Quaternion, SphereGeometry, Vector3 } from 'three'
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js'
import { seededRandom } from '../world/Forest'
import type { MonsterKind } from '../world/Monsters'

type Position = [number, number, number]

export function createMonsterGeometry(kind: MonsterKind, seed: number): BufferGeometry {
  const random = seededRandom(seed)
  const positions: number[] = []
  const grain: number[] = []
  const legPhases: number[] = []
  let legPhase = 0
  const mesh = new Mesh(new BufferGeometry(), new MeshBasicMaterial())
  const sample = new Vector3()
  const up = new Vector3(0, 1, 0)

  function points(shape: BufferGeometry, count: number, accent: number) {
    mesh.geometry = shape
    const sampler = new MeshSurfaceSampler(mesh) as MeshSurfaceSampler & {
      setRandomGenerator: (random: () => number) => MeshSurfaceSampler
    }
    sampler.setRandomGenerator(random).build()
    for (let i = 0; i < count; i++) {
      sampler.sample(sample)
      positions.push(sample.x, sample.y, sample.z)
      grain.push(random(), accent)
      legPhases.push(legPhase)
    }
    if (sampler.geometry !== shape) sampler.geometry.dispose()
    shape.dispose()
  }

  function body(center: Position, radii: Position, count: number, lean = 0, accent = 0.4) {
    const shape = new SphereGeometry(1, 14, 10)
    shape.scale(...radii).rotateZ(lean).translate(...center)
    points(shape, count, accent)
  }

  function limb(start: Position, end: Position, base: number, tip: number, count: number, accent = 0.35) {
    const a = new Vector3(...start)
    const b = new Vector3(...end)
    const line = b.clone().sub(a)
    const shape = new CylinderGeometry(tip, base, line.length(), 9, 1)
    const rotation = new Quaternion().setFromUnitVectors(up, line.normalize())
    shape.applyQuaternion(rotation).translate(...a.lerp(b, 0.5).toArray())
    points(shape, count, accent)
  }

  switch (kind) {
    case 'brute':
      body([0, 1.42, -0.04], [0.30, 0.47, 0.24], 365, -0.12)
      body([-0.03, 1.88, -0.08], [0.52, 0.34, 0.33], 650, 0.13)
      body([0.23, 2.21, 0.19], [0.19, 0.24, 0.20], 340, -0.20, 0.74)
      body([0.27, 2.11, 0.29], [0.11, 0.10, 0.14], 110)
      limb([0.35, 1.97, -0.08], [0.54, 2.11, -0.14], 0.13, 0.018, 60, 0.5)
      for (const side of [-1, 1]) {
        const shoulder: Position = [side * 0.45, 1.89 + side * 0.08, -0.03]
        const elbow: Position = [side * 0.70, 1.34, -0.18]
        const wrist: Position = [side * 0.82, 0.77, 0.20 + side * 0.08]
        body(shoulder, [0.19, 0.26, 0.22], 200, side * 0.44)
        limb(shoulder, elbow, 0.17, 0.11, 270)
        limb(elbow, wrist, 0.14, 0.074, 235)
        body(wrist, [0.099, 0.128, 0.088], 90)
        for (let finger = 0; finger < 3; finger++) {
          const x = wrist[0] + (finger - 1) * 0.062
          const joint: Position = [x + side * 0.025, wrist[1] - 0.19, wrist[2] + 0.02]
          limb([x, wrist[1] - 0.035, wrist[2]], joint, 0.026, 0.018, 37, 0.53)
          limb(joint, [x - side * 0.06, wrist[1] - 0.27, wrist[2] + 0.1], 0.018, 0.004, 20, 0.62)
        }
        limb([side * 0.20, 1.17, -0.04], [side * 0.3, 0.55, 0.07], 0.19, 0.11, 220)
        limb([side * 0.3, 0.55, 0.07], [side * 0.29, 0.10, -0.06], 0.105, 0.069, 125)
        body([side * 0.29, 0.09, 0.01], [0.11, 0.082, 0.19], 85)
      }
      break

    case 'crawler':
      body([0, 0.59, -0.24], [0.37, 0.31, 0.75], 625)
      body([0, 0.64, 0.24], [0.38, 0.29, 0.42], 350, 0, 0.59)
      body([0, 0.46, 0.71], [0.26, 0.17, 0.35], 360, 0, 0.72)
      for (const side of [-1, 1]) {
        for (let leg = 0; leg < 3; leg++) {
          legPhase = 1 + ((leg + Number(side > 0)) % 2) * Math.PI
          const z = 0.39 - leg * 0.44
          const knee: Position = [side * (0.71 + (leg === 1 ? 0.16 : 0)), 0.61 - leg * 0.04, z - 0.22]
          const foot: Position = [side * (0.96 + (leg === 1 ? 0.18 : 0)), 0.075, z + 0.13]
          limb([side * 0.22, 0.59, z], knee, 0.115, 0.064, 170)
          limb(knee, foot, 0.078, 0.029, 150)
          limb(foot, [foot[0] + side * 0.08, 0.035, foot[2] + 0.22], 0.038, 0.009, 40, 0.58)
        }
        legPhase = 0
        limb([side * 0.15, 0.43, 0.8], [side * 0.31, 0.28, 1.10], 0.062, 0.016, 105, 0.65)
      }
      for (let ridge = 0; ridge < 4; ridge++) {
        const z = 0.36 - ridge * 0.29
        limb([0, 0.82, z], [0.02, 1.11 - ridge * 0.043, z - 0.16], 0.072, 0.008, 52, 0.63)
      }
      break

    case 'stalker':
      body([0, 2.12, -0.08], [0.25, 0.57, 0.17], 460, -0.1)
      body([-0.10, 2.62, -0.11], [0.29, 0.21, 0.20], 335, 0.14)
      limb([-0.04, 2.63, 0], [0.05, 2.98, 0.09], 0.13, 0.075, 130)
      body([0.055, 3.02, 0.14], [0.13, 0.23, 0.14], 370, -0.14, 0.72)
      for (const side of [-1, 1]) {
        const shoulder: Position = [side * 0.24, 2.56, -0.08]
        const elbow: Position = [side * 0.45, 1.95, -0.22]
        const hand: Position = [side * 0.57, 1.36 + side * 0.10, 0.13]
        const knee: Position = [side * 0.31, 0.95, -0.18 + side * 0.22]
        limb(shoulder, elbow, 0.095, 0.048, 160)
        limb(elbow, hand, 0.054, 0.026, 150)
        limb(hand, [side * 0.48, hand[1] - 0.22, 0.25], 0.039, 0.007, 70, 0.65)
        limb([side * 0.135, 1.74, -0.08], knee, 0.105, 0.056, 195)
        limb(knee, [side * 0.32, 0.09, 0.08 - side * 0.20], 0.06, 0.029, 192)
        limb([side * 0.32, 0.09, 0.08 - side * 0.20], [side * 0.37, 0.04, 0.28 - side * 0.20], 0.048, 0.012, 48)
        const fork: Position = [side * 0.22, 3.32, -0.04]
        limb([side * 0.08, 3.12, 0.07], fork, 0.047, 0.027, 105, 0.57)
        limb(fork, [side * 0.37, 3.55 - side * 0.07, -0.21], 0.028, 0.004, 75, 0.62)
        limb(fork, [side * 0.14, 3.53, 0.02], 0.018, 0.003, 53, 0.58)
      }
      break


    case 'spider':
      body([0, 0.29, -0.24], [0.22, 0.17, 0.33], 335)
      body([0, 0.25, 0.14], [0.15, 0.11, 0.17], 245, 0, 0.68)
      for (const side of [-1, 1]) {
        for (let leg = 0; leg < 4; leg++) {
          const z = 0.15 - leg * 0.127
          const sweep = 0.33 - leg * 0.22
          const knee: Position = [side * (0.38 + 0.12 * Math.sin((leg + 1) * 0.63)), 0.39 - leg * 0.021, z + sweep * 0.58]
          const ankle: Position = [side * (0.55 + 0.12 * Math.sin((leg + 1) * 0.63)), 0.126, z + sweep]
          legPhase = 1 + ((leg + Number(side > 0)) % 2) * Math.PI + leg * 0.16
          limb([side * 0.09, 0.26, z], knee, 0.043, 0.025, 78)
          limb(knee, ankle, 0.029, 0.017, 62)
          limb(ankle, [ankle[0] + 0.065 * side, 0.025, ankle[2] + sweep * 0.23], 0.017, 0.005, 34, 0.61)
        }
        legPhase = 0
        limb([side * 0.08, 0.24, 0.24], [side * 0.09, 0.144, 0.36], 0.034, 0.008, 60, 0.84)
      }
      break

    case 'maw':
      body([0, 0.82, -0.34], [0.33, 0.3, 0.62], 540)
      body([0, 0.91, 0.22], [0.37, 0.34, 0.38], 365)
      body([0, 0.94, 0.65], [0.3, 0.23, 0.28], 335, 0, 0.66)
      body([0, 1.00, 0.96], [0.21, 0.095, 0.38], 260, 0, 0.72)
      limb([0, 0.83, 0.69], [0, 0.66, 1.26], 0.124, 0.086, 215, 0.65)
      limb([0, 0.88, -0.86], [0.16, 1.13, -1.45], 0.10, 0.018, 150)
      for (const side of [-1, 1]) {
        for (const z of [-0.63, 0.32]) {
          legPhase = 1 + (Number(z > 0) === Number(side > 0) ? Math.PI : 0)
          const ankle: Position = [side * 0.3, 0.13, z - 0.11]
          const knee: Position = [side * 0.36, 0.45, z + 0.1]
          limb([side * 0.22, 0.83, z], knee, 0.145, 0.082, 155)
          limb(knee, ankle, 0.085, 0.052, 122)
          body([ankle[0], 0.08, ankle[2] + 0.07], [0.079, 0.056, 0.14], 78)
        }
        legPhase = 0
        for (let tooth = 0; tooth < 4; tooth++) {
          const z = 0.91 + tooth * 0.095
          limb([side * 0.132, 0.97, z], [side * 0.119, 0.85, z + 0.027], 0.024, 0.004, 23, 0.92)
        }
      }
      break

    case 'wraith':
      body([0, 1.96, -0.04], [0.43, 0.43, 0.24], 530)
      body([0.05, 2.31, 0.1], [0.25, 0.32, 0.20], 485, 0.12, 0.65)
      body([0.07, 2.20, 0.22], [0.12, 0.143, 0.10], 220, 0.12, 0.84)
      for (let strip = 0; strip < 7; strip++) {
        const x = (strip - 3) * 0.115
        const elbow: Position = [x * 1.48, 1.13 + Math.sin(strip * 1.9) * 0.16, -0.10 - Math.cos(strip * 1.5) * 0.19]
        limb([x, 1.93, -0.04], elbow, 0.115, 0.059, 185)
        limb(elbow, [x * 1.7 + 0.15, 0.32 + (strip % 3) * 0.15, -0.25], 0.066, 0.007, 115, 0.31)
      }
      break

    case 'hopper':
      body([0, 1.35, -0.08], [0.25, 0.49, 0.30], 510, -0.18)
      body([0.06, 1.73, 0.38], [0.18, 0.24, 0.25], 350, -0.23, 0.7)
      limb([0, 1.22, -0.24], [-0.15, 1.03, -0.9], 0.11, 0.052, 150)
      limb([-0.15, 1.03, -0.9], [0.24, 0.78, -1.57], 0.055, 0.008, 170)
      for (const side of [-1, 1]) {
        const hip: Position = [side * 0.18, 1.24, -0.10]
        const knee: Position = [side * 0.37, 0.79, 0.43 + side * 0.08]
        const heel: Position = [side * 0.44, 0.27, -0.29 + side * 0.06]
        limb(hip, knee, 0.18, 0.11, 235)
        limb(knee, heel, 0.11, 0.045, 210)
        limb(heel, [side * 0.46, 0.066, 0.37], 0.048, 0.024, 148)
        limb([side * 0.13, 1.53, 0.17], [side * 0.3, 1.30, 0.50], 0.055, 0.019, 115)
        limb([side * 0.09, 1.87, 0.34], [side * 0.16, 2.12 - side * 0.08, 0.14], 0.048, 0.008, 78, 0.73)
      }
      break

    case 'shellback':
      body([0, 0.64, -0.12], [0.54, 0.48, 0.66], 785)
      body([0, 0.43, 0.53], [0.23, 0.16, 0.31], 245, 0, 0.68)
      for (let plate = 0; plate < 3; plate++) {
        const z = 0.31 - plate * 0.31
        body([0, 0.80 + plate * 0.044, z], [0.53, 0.29, 0.19], 295, 0, 0.61)
        for (const side of [-1, 1]) {
          limb([side * 0.28, 0.87, z], [side * (0.62 + plate * 0.035), 1.25, z - 0.25], 0.082, 0.010, 95, 0.76)
        }
      }
      for (const side of [-1, 1]) {
        for (const z of [-0.45, 0.28]) {
          legPhase = 1 + (Number(z > 0) === Number(side > 0) ? Math.PI : 0)
          limb([side * 0.32, 0.50, z], [side * 0.57, 0.095, z + 0.10], 0.17, 0.095, 195)
          body([side * 0.57, 0.094, z + 0.14], [0.13, 0.073, 0.14], 100)
        }
        legPhase = 0
      }
      break
  }

  mesh.material.dispose()
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('grain', new BufferAttribute(new Float32Array(grain), 2))
  geometry.setAttribute('legPhase', new BufferAttribute(new Float32Array(legPhases), 1))
  geometry.computeBoundingSphere()
  // Pad generously: the vertex shader displaces limbs up to ~0.35 units.
  geometry.boundingSphere!.radius += 0.45
  return geometry
}
