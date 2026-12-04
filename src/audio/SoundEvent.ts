import type { Point } from '../world/Level'

export type SoundSource = 'manual' | 'microphone' | 'footstep' | 'sprint' | 'crouch' | 'door' | 'machinery' | 'cargo' | 'terminal'
export type SoundEvent = Readonly<{
  position: Point
  intensity: number
  radius: number
  source: SoundSource
  timestamp: number
}>

export const minRadius = 1
export const maxRadius = 14
export const pulseSpeed = 18
export const pulseFade = 1.4

export function createSoundEvent(position: Point, intensity: number, source: SoundSource, timestamp: number): SoundEvent {
  const strength = Number.isNaN(intensity) ? 0 : Math.max(0, Math.min(1, intensity))
  return {
    position: { ...position },
    intensity: strength,
    radius: minRadius + (maxRadius - minRadius) * strength,
    source,
    timestamp,
  }
}

export function pulseLight(event: SoundEvent, distance: number, now: number): number {
  if (distance > event.radius) return 0
  const distanceTime = distance / pulseSpeed
  const age = now - (event.timestamp + distanceTime)
  if (age < 0 || now >= event.timestamp + distanceTime + pulseFade) return 0
  return event.intensity * (1 - 0.55 * distance / event.radius) * (1 - age / pulseFade)
}

export function pulseExpired(event: SoundEvent, now: number): boolean {
  return now >= event.timestamp + event.radius / pulseSpeed + pulseFade
}
