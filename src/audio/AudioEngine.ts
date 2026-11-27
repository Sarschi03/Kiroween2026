export class AudioEngine {
  private context: AudioContext | undefined
  private master: GainNode | undefined
  private readonly voices = new Set<OscillatorNode>()

  activate(volume: number) {
    try {
      this.context ??= new AudioContext()
      if (!this.master) {
        this.master = this.context.createGain()
        this.master.gain.value = volume
        this.master.connect(this.context.destination)
      }
      this.setVolume(volume)
      void this.context.resume().catch(() => {})
    } catch {
      // Visual feedback is available if audio cannot start.
    }
  }

  setVolume(volume: number) {
    if (this.master && this.context) this.master.gain.setTargetAtTime(volume, this.context.currentTime, 0.03)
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

  silence() {
    for (const voice of this.voices) voice.stop()
  }

  dispose() {
    this.silence()
    this.master?.disconnect()
    void this.context?.close().catch(() => {})
    this.master = undefined
    this.context = undefined
  }
}
