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

export type MicrophoneOptions = {
  /** Called when a pulse should fire (0–1 intensity, louder = more visible). */
  onPulse: (intensity: number) => void
  /** Called when access is denied or the device is unsupported. */
  onError: (reason: 'denied' | 'unsupported') => void
}

const FFT_SIZE = 1024   // larger window → more stable RMS, picks up quieter sounds

/** RMS below this is considered silence (after calibration). */
const NOISE_FLOOR_DEFAULT = 0.0015

/**
 * Minimum RMS above noise floor to count as "speaking".
 * Very low so a soft breath or whisper registers.
 */
const THRESHOLD = 0.0022

/** Re-pulse cadence while continuously speaking (seconds). */
const SPEAK_PULSE_INTERVAL = 0.16

/**
 * Smoothing on RMS (0 = no smoothing, 1 = never changes).
 * Near-instant response.
 */
const SMOOTH = 0.2

/**
 * Scale factor mapping (RMS above floor) → intensity 0–1.
 * 0.028 means normal speech → ~1.0, soft voice → ~0.4.
 */
const INTENSITY_SCALE = 0.028

export class Microphone {
  private context: AudioContext | undefined
  private stream: MediaStream | undefined
  private source: MediaStreamAudioSourceNode | undefined
  private analyser: AnalyserNode | undefined
  private rafId = 0
  private noiseFloor = NOISE_FLOOR_DEFAULT
  private smoothedRms = 0
  private lastPulseAt = -Infinity
  private enabled = false
  private readonly data = new Float32Array(FFT_SIZE)

  constructor(private readonly options: MicrophoneOptions) {}

  /** Request microphone access and start listening. Safe to call multiple times. */
  async enable(): Promise<void> {
    if (this.enabled) return
    if (!navigator.mediaDevices?.getUserMedia) {
      this.options.onError('unsupported')
      return
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,  // keep raw signal for game use
          noiseSuppression: false,
          autoGainControl: false,
        },
        video: false,
      })
    } catch {
      this.options.onError('denied')
      return
    }
    this.enabled = true
    this.context = new AudioContext()
    this.source = this.context.createMediaStreamSource(this.stream)
    this.analyser = this.context.createAnalyser()
    this.analyser.fftSize = FFT_SIZE
    // We handle smoothing ourselves for tighter control.
    this.analyser.smoothingTimeConstant = 0.0
    this.source.connect(this.analyser)
    // Calibrate noise floor over the first 800 ms.
    this.calibrate()
    this.loop()
  }

  /** Stop the microphone and release all resources. */
  disable() {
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
  }

  get isEnabled(): boolean {
    return this.enabled
  }

  private calibrate() {
    if (!this.analyser) return
    const samples: number[] = []
    const startTime = performance.now()
    const measure = () => {
      if (!this.analyser || performance.now() - startTime > 800) {
        if (samples.length > 0) {
          samples.sort((a, b) => a - b)
          // Use the 85th-percentile so occasional background noise sets the floor.
          const floor = samples[Math.floor(samples.length * 0.85)] ?? NOISE_FLOOR_DEFAULT
          this.noiseFloor = Math.max(NOISE_FLOOR_DEFAULT, floor)
        }
        return
      }
      samples.push(this.rms())
      requestAnimationFrame(measure)
    }
    requestAnimationFrame(measure)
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
    this.smoothedRms = SMOOTH * this.smoothedRms + (1 - SMOOTH) * raw

    const above = Math.max(0, this.smoothedRms - this.noiseFloor)
    if (above < THRESHOLD) return

    const nowS = performance.now() / 1000
    // While speaking, re-pulse continuously — vision lasts as long as the
    // voice does, with only a short cadence between pulses.
    if (nowS - this.lastPulseAt < SPEAK_PULSE_INTERVAL) return
    this.lastPulseAt = nowS

    // Louder → higher intensity (bigger radius, more revealed).
    const intensity = Math.min(1, above / INTENSITY_SCALE)
    this.options.onPulse(Math.max(0.18, intensity))
  }
}
