/**
 * Microphone input → echolocation pulses.
 *
 * Rules:
 *  - Mic access is requested explicitly (never on load).
 *  - Audio is never recorded, transmitted, stored or persisted — only
 *    real-time amplitude is read via AnalyserNode.
 *  - Microphone tracks are stopped when disabled or the game leaves.
 *  - Works identically without mic; keyboard Space is an equivalent.
 */

export type MicStatus = 'off' | 'requesting' | 'calibrating' | 'listening'
export type MicrophoneOptions = {
  sensitivity: () => number
  onLevel: (status: MicStatus, level: number) => void
  /** Called when access is denied or the device is unsupported. */
  onError: (reason: 'denied' | 'unsupported') => void
}

const FFT_SIZE = 1024   // larger window → more stable RMS, picks up quieter sounds

/** RMS below this is considered silence (after calibration). */
const NOISE_FLOOR_DEFAULT = 0.0015

/**
 * Minimum RMS above noise floor to count as "speaking".
 * Reject background noise and breathing after calibration.
 */
const THRESHOLD = 0.0068

/**
 * Scale factor mapping (RMS above floor) → intensity 0–1.
 * 0.075 above the floor → ~1.0, soft voice → ~0.4.
 */
const INTENSITY_SCALE = 0.075

export class Microphone {
  private context: AudioContext | undefined
  private stream: MediaStream | undefined
  private source: MediaStreamAudioSourceNode | undefined
  private analyser: AnalyserNode | undefined
  private rafId = 0
  private noiseFloor = NOISE_FLOOR_DEFAULT
  private smoothedRms = 0
  private request = 0
  private pending = false
  private lastSampleAt = 0
  private nextMeterAt = 0
  private meterPeak = 0
  private calibratingUntil = 0
  private calibration: number[] = []
  intensity = 0
  private enabled = false
  private readonly data = new Float32Array(FFT_SIZE)

  constructor(private readonly options: MicrophoneOptions) {}

  /** Request microphone access and start listening. Safe to call multiple times. */
  async enable(): Promise<void> {
    if (this.enabled || this.pending) return
    if (!navigator.mediaDevices?.getUserMedia) {
      this.options.onError('unsupported')
      return
    }
    const request = ++this.request
    this.pending = true
    this.options.onLevel('requesting', 0)
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: false,
        },
        video: false,
      })
    } catch {
      if (request === this.request) {
        this.pending = false
        this.options.onLevel('off', 0)
        this.options.onError('denied')
      }
      return
    }
    if (request !== this.request) {
      stream.getTracks().forEach((track) => track.stop())
      return
    }
    this.pending = false
    this.stream = stream
    this.enabled = true
    try {
      this.context = new AudioContext()
    } catch {
      this.disable()
      this.options.onError('unsupported')
      return
    }
    void this.context.resume().catch(() => {})
    this.source = this.context.createMediaStreamSource(this.stream)
    this.analyser = this.context.createAnalyser()
    this.analyser.fftSize = FFT_SIZE
    // We handle smoothing ourselves for tighter control.
    this.analyser.smoothingTimeConstant = 0.0
    this.source.connect(this.analyser)
    // Calibrate noise floor over the first 800 ms.
    this.calibration = []
    this.lastSampleAt = performance.now()
    this.calibratingUntil = this.lastSampleAt + 800
    this.options.onLevel('calibrating', 0)
    this.loop()
  }

  /** Stop the microphone and release all resources. */
  disable() {
    this.request++
    this.pending = false
    this.intensity = 0
    this.enabled = false
    cancelAnimationFrame(this.rafId)
    this.stream?.getTracks().forEach((t) => t.stop())
    this.source?.disconnect()
    void this.context?.close().catch(() => {})
    this.stream = undefined
    this.source = undefined
    this.analyser = undefined
    this.context = undefined
    this.smoothedRms = 0
    this.meterPeak = 0
    this.nextMeterAt = 0
    this.options.onLevel('off', 0)
  }

  get isEnabled(): boolean {
    return this.enabled
  }

  /** True RMS using float time-domain data — more accurate than byte domain. */
  private rms(): number {
    if (!this.analyser) return 0
    this.analyser.getFloatTimeDomainData(this.data)
    let sum = 0
    for (let i = 0; i < this.data.length; i++) {
      const v = this.data[i]!
      sum += v * v
    }
    return Math.sqrt(sum / this.data.length)
  }

  private loop() {
    if (!this.enabled) return
    this.rafId = requestAnimationFrame(() => this.loop())

    const raw = this.rms()
    const now = performance.now()
    const dt = Math.max(1, now - this.lastSampleAt)
    this.lastSampleAt = now
    if (now < this.calibratingUntil) {
      this.calibration.push(raw)
      return
    }
    if (this.calibration.length) {
      this.calibration.sort((a, b) => a - b)
      this.noiseFloor = Math.max(NOISE_FLOOR_DEFAULT, this.calibration[Math.floor(this.calibration.length * 0.30)]!)
      this.calibration = []
    }
    const responseMs = raw > this.smoothedRms ? 12 : 28
    this.smoothedRms += (raw - this.smoothedRms) * (1 - Math.exp(-dt / responseMs))
    const above = Math.max(0, this.smoothedRms - this.noiseFloor) * this.options.sensitivity()
    const threshold = this.intensity > 0 ? THRESHOLD * 0.65 : THRESHOLD
    this.intensity = above >= threshold ? Math.min(1, 0.17 + above / INTENSITY_SCALE) : 0
    // Peak within each display interval so even a short clap registers in the HUD.
    this.meterPeak = Math.max(this.meterPeak, this.intensity)
    if (now >= this.nextMeterAt) {
      this.options.onLevel('listening', Math.round(this.meterPeak * 100) / 100)
      this.nextMeterAt = now + 65
      this.meterPeak = 0
    }
  }
}
