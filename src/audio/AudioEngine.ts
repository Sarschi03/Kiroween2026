export class AudioEngine {
  private context: AudioContext | undefined
  private master: GainNode | undefined
  private ambientNode: GainNode | undefined
  private readonly voices = new Set<OscillatorNode>()
  private ambienceStarted = false
  private ambienceVolume = 1
  private threat = 0
  private paused = false
  private musicAbort: AbortController | undefined
  private musicSource: AudioBufferSourceNode | undefined
  private musicCalm: GainNode | undefined
  private musicThreat: GainNode | undefined

  activate(volume: number) {
    try {
      this.context ??= new AudioContext()
      if (!this.master) {
        this.master = this.context.createGain()
        this.master.gain.value = volume
        this.master.connect(this.context.destination)
      }
      this.setVolume(volume)
      void this.context.resume().then(() => {
        if (!this.context || this.context.state === 'closed') return
        if (!this.ambienceStarted) {
          this.ambienceStarted = true
          this.startAmbience()
          void this.startMusic()
        }
      }).catch(() => {})
    } catch {
      // Visual feedback is available if audio cannot start.
    }
  }

  setVolume(volume: number) {
    if (this.master && this.context) this.master.gain.setTargetAtTime(this.unit(volume), this.context.currentTime, 0.03)
  }

  setAmbienceVolume(volume: number) {
    this.ambienceVolume = this.unit(volume)
    this.updateAmbienceMix()
  }

  /** 0 = distant/absent, 1 = close threat; total ambience gain is capped at 1.3x. */
  setThreatIntensity(intensity: number) {
    const threat = this.unit(intensity)
    if (Math.abs(threat - this.threat) < 0.01) return
    this.threat = threat
    this.updateAmbienceMix()
  }

  private unit(value: number) { return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0 }

  private updateAmbienceMix() {
    const ctx = this.context
    if (!ctx) return
    this.ambientNode?.gain.setTargetAtTime(
      this.paused ? 0 : 0.38 * this.ambienceVolume * (1 + 0.3 * this.threat), ctx.currentTime, 1.2)
    // Linear crossfade keeps the summed music gain constant before the capped bus boost.
    this.musicCalm?.gain.setTargetAtTime(0.16 * (1 - this.threat), ctx.currentTime, 1.2)
    this.musicThreat?.gain.setTargetAtTime(0.16 * this.threat, ctx.currentTime, 1.2)
  }

  private async startMusic() {
    const ctx = this.context
    const ambient = this.ambientNode
    if (!ctx || !ambient) return
    const controller = new AbortController()
    this.musicAbort = controller
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}audio/horror-suspense.mp3`, { signal: controller.signal })
      if (!response.ok) throw new Error(`Music HTTP ${response.status}`)
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer())
      if (controller.signal.aborted || this.context !== ctx || ctx.state === 'closed') return
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true
      // One recording feeds two timbral layers: a muffled bed and its exposed, harsher score.
      const calmFilter = ctx.createBiquadFilter()
      calmFilter.type = 'lowpass'
      calmFilter.frequency.value = 650
      const threatFilter = ctx.createBiquadFilter()
      threatFilter.type = 'lowpass'
      threatFilter.frequency.value = 6500
      const calm = ctx.createGain()
      const threat = ctx.createGain()
      calm.gain.value = 0
      threat.gain.value = 0
      source.connect(calmFilter).connect(calm).connect(ambient)
      source.connect(threatFilter).connect(threat).connect(ambient)
      source.onended = () => {
        source.disconnect()
        calmFilter.disconnect()
        threatFilter.disconnect()
        calm.disconnect()
        threat.disconnect()
      }
      this.musicSource = source
      this.musicCalm = calm
      this.musicThreat = threat
      source.start()
      this.updateAmbienceMix()
    } catch (error) {
      if (!controller.signal.aborted) console.warn('Ambient music unavailable; using procedural ambience.', error)
    }
  }

  sonar(intensity: number) {
    if (!this.context || !this.master || this.context.state !== 'running') return
    const context = this.context
    const start = context.currentTime
    const envelope = context.createGain()
    const tone = context.createOscillator()
    tone.type = 'sine'
    tone.frequency.setValueAtTime(720, start)
    tone.frequency.exponentialRampToValueAtTime(155, start + 0.32)
    envelope.gain.setValueAtTime(0.0001, start)
    envelope.gain.exponentialRampToValueAtTime(0.11 * intensity + 0.0001, start + 0.019)
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + 0.46)
    tone.connect(envelope).connect(this.master)
    this.voices.add(tone)
    tone.onended = () => {
      tone.disconnect()
      envelope.disconnect()
      this.voices.delete(tone)
    }
    tone.start(start)
    tone.stop(start + 0.48)
  }

  /**
   * Layered horror ambient soundtrack:
   *   Layer 1 — sub-bass drone (25 Hz filtered through low-pass)
   *   Layer 2 — mid-range dark pad (3 detuned oscillators at 48, 72, 96 Hz)
   *   Layer 3 — high metallic shimmer (filtered noise)
   *   Layer 4 — slow LFO tremolo on the whole ambient bus
   *   Layer 5 — periodic deep "heartbeat" thud (~0.5 Hz)
   */
  private startAmbience() {
    const ctx = this.context
    const master = this.master
    if (!ctx || !master) return

    this.ambientNode = ctx.createGain()
    this.ambientNode.gain.value = 0
    this.ambientNode.connect(master)
    const ambient = this.ambientNode

    // Fade in slowly over 4 s so the player isn't startled.
    ambient.gain.setTargetAtTime(this.paused ? 0 : 0.38 * this.ambienceVolume, ctx.currentTime, 1.6)

    // LFO tremolo bus: slow 0.11 Hz swell that pulses the whole ambience.
    const lfo = ctx.createOscillator()
    const lfoGain = ctx.createGain()
    lfo.type = 'sine'
    lfo.frequency.value = 0.11
    lfoGain.gain.value = 0.18
    const tremoloGain = ctx.createGain()
    tremoloGain.gain.value = 0.82
    lfo.connect(lfoGain)
    lfoGain.connect(tremoloGain.gain)
    lfo.start()

    // ── Layer 1: sub-bass drone ──────────────────────────────────────────
    const subOsc = ctx.createOscillator()
    subOsc.type = 'sawtooth'
    subOsc.frequency.value = 25.3
    const subFilter = ctx.createBiquadFilter()
    subFilter.type = 'lowpass'
    subFilter.frequency.value = 60
    subFilter.Q.value = 1.4
    const subGain = ctx.createGain()
    subGain.gain.value = 0.55
    subOsc.connect(subFilter).connect(subGain).connect(tremoloGain)
    subOsc.start()

    // ── Layer 2: mid dark pad (3 oscillators slightly detuned) ───────────
    const padFreqs = [47.8, 72.1, 96.5]
    const padDetune = [0, +7, -11]  // cents
    for (let i = 0; i < 3; i++) {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = padFreqs[i]!
      osc.detune.value = padDetune[i]!
      const g = ctx.createGain()
      g.gain.value = 0.14 + i * 0.04
      osc.connect(g).connect(tremoloGain)
      osc.start()
    }

    // ── Layer 3: filtered white noise shimmer ────────────────────────────
    const bufferSize = ctx.sampleRate * 2
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const noiseData = noiseBuffer.getChannelData(0)
    for (let i = 0; i < bufferSize; i++) noiseData[i] = Math.random() * 2 - 1
    const noiseSource = ctx.createBufferSource()
    noiseSource.buffer = noiseBuffer
    noiseSource.loop = true
    const noiseHighpass = ctx.createBiquadFilter()
    noiseHighpass.type = 'highpass'
    noiseHighpass.frequency.value = 1800
    noiseHighpass.Q.value = 0.6
    const noiseLowpass = ctx.createBiquadFilter()
    noiseLowpass.type = 'lowpass'
    noiseLowpass.frequency.value = 4200
    noiseLowpass.Q.value = 0.8
    const noiseGain = ctx.createGain()
    noiseGain.gain.value = 0.045
    noiseSource.connect(noiseHighpass).connect(noiseLowpass).connect(noiseGain).connect(tremoloGain)
    noiseSource.start()

    // ── Layer 4: deep "heartbeat" thud loop ─────────────────────────────
    const scheduleBeat = (when: number) => {
      if (!this.context || this.context.state !== 'running') return
      // The beat interval varies slightly to feel organic and anxious.
      const interval = 2.1 + Math.sin(when * 0.07) * 0.35

      const beatEnv = ctx.createGain()
      beatEnv.gain.setValueAtTime(0.0001, when)
      beatEnv.gain.exponentialRampToValueAtTime(0.28, when + 0.018)
      beatEnv.gain.exponentialRampToValueAtTime(0.0001, when + 0.19)

      const beatOsc = ctx.createOscillator()
      beatOsc.type = 'sine'
      beatOsc.frequency.setValueAtTime(55, when)
      beatOsc.frequency.exponentialRampToValueAtTime(28, when + 0.19)
      beatOsc.connect(beatEnv).connect(ambient)
      beatOsc.start(when)
      beatOsc.stop(when + 0.22)
      beatOsc.onended = () => {
        beatOsc.disconnect()
        beatEnv.disconnect()
        scheduleBeat(ctx.currentTime + interval)
      }
    }
    scheduleBeat(ctx.currentTime + 1.8)

    // ── Layer 5: distant metallic scrape (sporadic) ──────────────────────
    const scheduleScrape = (when: number) => {
      if (!this.context || this.context.state !== 'running') return
      const nextIn = 8.5 + Math.random() * 11.4

      const scrapeEnv = ctx.createGain()
      scrapeEnv.gain.setValueAtTime(0.0001, when)
      scrapeEnv.gain.linearRampToValueAtTime(0.11, when + 0.6)
      scrapeEnv.gain.linearRampToValueAtTime(0.0001, when + 2.1)

      const scrapeOsc = ctx.createOscillator()
      scrapeOsc.type = 'sawtooth'
      const baseFreq = 180 + Math.random() * 240
      scrapeOsc.frequency.setValueAtTime(baseFreq, when)
      scrapeOsc.frequency.linearRampToValueAtTime(baseFreq * 0.62, when + 2.1)
      const scrapeFilter = ctx.createBiquadFilter()
      scrapeFilter.type = 'bandpass'
      scrapeFilter.frequency.value = baseFreq * 1.4
      scrapeFilter.Q.value = 8
      const scrapeGain = ctx.createGain()
      scrapeGain.gain.value = 0.055

      scrapeOsc.connect(scrapeFilter).connect(scrapeGain).connect(scrapeEnv).connect(ambient)
      scrapeOsc.start(when)
      scrapeOsc.stop(when + 2.2)
      scrapeOsc.onended = () => {
        scrapeOsc.disconnect()
        scrapeFilter.disconnect()
        scrapeGain.disconnect()
        scrapeEnv.disconnect()
        scheduleScrape(ctx.currentTime + nextIn)
      }
    }
    scheduleScrape(ctx.currentTime + 3.5)

    tremoloGain.connect(ambient)
  }

  silence() {
    this.paused = true
    for (const voice of this.voices) voice.stop()
    // Fade ambient out quickly but don't stop — it resumes on unpause.
    if (this.ambientNode && this.context) {
      this.ambientNode.gain.setTargetAtTime(0, this.context.currentTime, 0.3)
    }
  }

  resumeAmbience() {
    this.paused = false
    this.updateAmbienceMix()
  }

  dispose() {
    this.silence()
    this.musicAbort?.abort()
    this.musicSource?.stop()
    this.musicSource = undefined
    this.musicCalm = undefined
    this.musicThreat = undefined
    this.master?.disconnect()
    void this.context?.close().catch(() => {})
    this.master = undefined
    this.ambientNode = undefined
    this.context = undefined
    this.ambienceStarted = false
  }
}
