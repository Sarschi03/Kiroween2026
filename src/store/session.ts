import { create } from 'zustand'
import type { areaAt } from '../world/Forest'

type Mode = 'title' | 'playing' | 'paused'
type Settings = { sensitivity: number; volume: number; reducedMotion: boolean }
type Session = Settings & {
  mode: Mode
  area: ReturnType<typeof areaAt>
  setArea: (area: ReturnType<typeof areaAt>) => void
  pulseCount: number
  setMode: (mode: Mode) => void
  recordPulse: () => void
  clearPulses: () => void
  setSettings: (settings: Partial<Settings>) => void
}

export const useSession = create<Session>((set) => ({
  mode: 'title',
  area: 'Facility',
  setArea: (area) => set({ area }),
  pulseCount: 0,
  sensitivity: 1,
  volume: 0.65,
  reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  setMode: (mode) => set({ mode }),
  recordPulse: () => set((state) => ({ pulseCount: state.pulseCount + 1 })),
  clearPulses: () => set({ pulseCount: 0, area: 'Facility' }),
  setSettings: (settings) => set(settings),
}))
