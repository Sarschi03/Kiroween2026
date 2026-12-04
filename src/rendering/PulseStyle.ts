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
  footstep: { fade: 0.52, edge: 0.055, gain: 1.5, cyan: 0.95, priority: 0 },
  sprint:   { fade: 0.65, edge: 0.065, gain: 1.4, cyan: 0.90, priority: 0 },
  crouch:   { fade: 0.38, edge: 0.042, gain: 0.90, cyan: 0.98, priority: 0 },
  manual:   { fade: 1.55, edge: 0.098, gain: 1.35, cyan: 0.64, priority: 2 },
  microphone: { fade: 1.40, edge: 0.085, gain: 1.25, cyan: 0.70, priority: 2 },
  door:     { fade: 0.90, edge: 0.070, gain: 1.10, cyan: 0.80, priority: 1 },
  machinery:{ fade: 0.75, edge: 0.072, gain: 1.05, cyan: 0.82, priority: 1 },
  terminal: { fade: 2.4, edge: 0.24, gain: 2.15, cyan: 0.65, priority: 3 },
  cargo:    { fade: 1.20, edge: 0.080, gain: 1.15, cyan: 0.65, priority: 2 },
} as const satisfies Record<SoundSource, Style>
