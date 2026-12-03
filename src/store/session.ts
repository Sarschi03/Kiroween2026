import { create } from 'zustand'
import type { areaAt } from '../world/Forest'

type Mode = 'title' | 'playing' | 'paused' | 'victory'
type Settings = {
  sensitivity: number
  volume: number
  reducedMotion: boolean
  micEnabled: boolean
}
type Session = Settings & {
  mode: Mode
  area: ReturnType<typeof areaAt>
  setArea: (area: ReturnType<typeof areaAt>) => void
  awareness: 'Undetected' | 'Sound investigated' | 'Pursuit' | 'Searching'
  noise: number
  mission: string
  setMission: (mission: string) => void
  setAwareness: (awareness: Session['awareness'], noise: number) => void
  pulseCount: number
  micError: 'denied' | 'unsupported' | undefined
  setMode: (mode: Mode) => void
  recordPulse: () => void
  clearPulses: () => void
  setSettings: (settings: Partial<Settings>) => void
  setMicError: (reason: 'denied' | 'unsupported') => void
}

export const useSession = create<Session>((set) => ({
  mode: 'title',
  area: 'Facility',
  setArea: (area) => set({ area }),
  awareness: 'Undetected',
  noise: 0,
  mission: 'Find the Kiro logo · Send a pulse · E to pick up',
  setMission: (mission) => set({ mission }),
  setAwareness: (awareness, noise) => set({ awareness, noise }),
  pulseCount: 0,
  sensitivity: 1,
  volume: 0.65,
  reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  micEnabled: false,
  micError: undefined,
  setMode: (mode) => set({ mode }),
  recordPulse: () => set((state) => ({ pulseCount: state.pulseCount + 1 })),
  clearPulses: () => set({ pulseCount: 0, area: 'Facility', micError: undefined, awareness: 'Undetected', noise: 0, mission: 'Find the Kiro logo · Send a pulse · E to pick up' }),
  setSettings: (settings) => set(settings),
  setMicError: (reason) => set({ micError: reason, micEnabled: false }),
}))
