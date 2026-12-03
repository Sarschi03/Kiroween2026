import { afterEach, describe, expect, it, vi } from 'vitest'
import { AudioEngine } from '../../src/audio/AudioEngine'

const parameter = () => ({ value: 0, setTargetAtTime: vi.fn(), setValueAtTime: vi.fn(),
  exponentialRampToValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() })
const node = () => ({ connect: vi.fn((target: unknown) => target), disconnect: vi.fn(),
  start: vi.fn(), stop: vi.fn(), gain: parameter(), frequency: parameter(), detune: parameter(), Q: parameter() })
class TestAudioContext {
  static current: TestAudioContext
  state = 'running'
  currentTime = 0
  sampleRate = 100
  destination = node()
  gains: ReturnType<typeof node>[] = []
  sources: ReturnType<typeof node>[] = []
  constructor() { TestAudioContext.current = this }
  resume = vi.fn(async () => {})
  close = vi.fn(async () => { this.state = 'closed' })
  createGain = () => { const gain = node(); this.gains.push(gain); return gain }
  createOscillator = node
  createBiquadFilter = node
  createBufferSource = () => { const source = node(); this.sources.push(source); return source }
  createBuffer = () => ({ getChannelData: () => new Float32Array(200) })
  decodeAudioData = vi.fn(async () => ({ duration: 140 }))
}

describe('gesture-activated music mix', () => {
  let audio: AudioEngine | undefined
  afterEach(() => { audio?.dispose(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

  it('starts on activation, caps threat boost, preserves pause and stops the music on disposal', async () => {
    vi.stubGlobal('AudioContext', TestAudioContext)
    const fetchTrack = vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }))
    vi.stubGlobal('fetch', fetchTrack)
    audio = new AudioEngine()
    expect(fetchTrack).not.toHaveBeenCalled()
    audio.activate(0.5)
    await vi.waitFor(() => expect(TestAudioContext.current.sources.length).toBe(2))
    const context = TestAudioContext.current
    audio.setThreatIntensity(10)
    const ambient = context.gains[1]!
    expect(ambient.gain.setTargetAtTime).toHaveBeenLastCalledWith(0.38 * 1.3, 0, 1.2)
    audio.setAmbienceVolume(0.5)
    expect(ambient.gain.setTargetAtTime).toHaveBeenLastCalledWith(0.38 * 0.5 * 1.3, 0, 1.2)
    const calm = context.gains.at(-2)!
    const threat = context.gains.at(-1)!
    expect(calm.gain.setTargetAtTime).toHaveBeenLastCalledWith(0, 0, 1.2)
    expect(threat.gain.setTargetAtTime).toHaveBeenLastCalledWith(0.16, 0, 1.2)
    audio.silence()
    audio.setThreatIntensity(0.5)
    expect(ambient.gain.setTargetAtTime).toHaveBeenLastCalledWith(0, 0, 1.2)
    audio.resumeAmbience()
    expect(ambient.gain.setTargetAtTime).toHaveBeenLastCalledWith(0.38 * 0.5 * 1.15, 0, 1.2)
    audio.dispose()
    audio = undefined
    expect(context.sources[1]!.stop).toHaveBeenCalledOnce()
    expect(context.close).toHaveBeenCalledOnce()
  })

  it('keeps procedural ambience available when the recording cannot load', async () => {
    vi.stubGlobal('AudioContext', TestAudioContext)
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    audio = new AudioEngine()
    audio.activate(0.5)
    await vi.waitFor(() => expect(warn).toHaveBeenCalled())
    expect(TestAudioContext.current.sources).toHaveLength(1) // Procedural noise bed.
    audio.sonar(0.9)
    expect(TestAudioContext.current.gains.length).toBeGreaterThan(10)
  })
})
