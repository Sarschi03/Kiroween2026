import { maxHearts } from '../world/Objectives'
import { create } from 'zustand'
import type { MicStatus } from '../audio/Microphone'
import type { areaAt } from '../world/Forest'

type Mode = 'title' | 'microphone' | 'playing' | 'paused' | 'victory' | 'dead'
export type RunStats = { seconds: number; scans: number; hits: number; hearts: number }
const initialMission = 'Awakening - Use Space to scan the room'

type Settings = {
  sensitivity: number
  volume: number
  reducedMotion: boolean
  micSensitivity: number
  micEnabled: boolean
}
type Session = Settings & {
  mode: Mode
  area: ReturnType<typeof areaAt>
  setArea: (area: ReturnType<typeof areaAt>) => void
  awareness: 'Undetected' | 'Sound investigated' | 'Pursuit' | 'Searching'
  noise: number
  hearts: number
  stats?: RunStats
  setHearts: (hearts: number) => void
  setStats: (stats: RunStats) => void
  mission: string
  setMission: (mission: string) => void
  setAwareness: (awareness: Session['awareness'], noise: number) => void
  pulseCount: number
  micStatus: MicStatus
  micLevel: number
  setMicReading: (micStatus: MicStatus, micLevel: number) => void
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
  hearts: maxHearts,
  setHearts: (hearts) => set({ hearts }),
  setStats: (stats) => set({ stats }),
  mission: initialMission,
  setMission: (mission) => set({ mission }),
  setAwareness: (awareness, noise) => set({ awareness, noise }),
  pulseCount: 0,
  sensitivity: 1,
  volume: 0.65,
  reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  micSensitivity: 1,
  micEnabled: false,
  micStatus: 'off',
  micLevel: 0,
  setMicReading: (micStatus, micLevel) => set((state) =>
    state.micLevel === micLevel && state.micStatus === micStatus ? state : { micStatus, micLevel }),
  micError: undefined,
  setMode: (mode) => set({ mode }),
  recordPulse: () => set((state) => ({ pulseCount: state.pulseCount + 1 })),
  clearPulses: () => set({ pulseCount: 0, area: 'Facility', micError: undefined, awareness: 'Undetected', noise: 0, mission: initialMission, hearts: maxHearts, stats: undefined }),
  setSettings: (settings) => set(settings.micEnabled ? { ...settings, micError: undefined } : settings),
  setMicError: (reason) => set({ micError: reason, micEnabled: false }),
}))
