import type { SoundSource } from '../audio/SoundEvent'

type Style = Readonly<{
  fade: number
  edge: number
  gain: number
  cyan: number
  priority: number
}>

// Presentation only. Origin, reach, source and strength come from the shared event.
export const pulseStyle = {
  footstep: { fade: 0.42, edge: 0.048, gain: 1.1, cyan: 0.95, priority: 0 },
  sprint: { fade: 0.54, edge: 0.057, gain: 0.92, cyan: 0.9, priority: 0 },
  crouch: { fade: 0.32, edge: 0.04, gain: 0.64, cyan: 0.98, priority: 0 },
  manual: { fade: 1.25, edge: 0.092, gain: 0.93, cyan: 0.64, priority: 2 },
  microphone: { fade: 1.05, edge: 0.078, gain: 0.86, cyan: 0.7, priority: 2 },
  door: { fade: 0.75, edge: 0.063, gain: 0.78, cyan: 0.8, priority: 1 },
  machinery: { fade: 0.62, edge: 0.066, gain: 0.73, cyan: 0.82, priority: 1 },
} as const satisfies Record<SoundSource, Style>
