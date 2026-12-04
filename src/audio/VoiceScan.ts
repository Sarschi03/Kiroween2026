export type VoiceReading = { held: number; pulse: number }

const holdAfter = 0.18
const releaseAfter = 0.17

/** A short sound releases a single wave. Longer speech holds a scan open. */
export class VoiceScan {
  private beganAt = -Infinity
  private lastSoundAt = -Infinity
  private peak = 0
  private held = false

  update(intensity: number, now: number): VoiceReading {
    if (intensity > 0) {
      if (!this.peak) this.beganAt = now
      this.lastSoundAt = now
      this.peak = Math.max(this.peak, intensity)
      if (now - this.beganAt >= holdAfter) this.held = true
    } else if (now - this.lastSoundAt >= releaseAfter) {
      const pulse = this.held ? 0 : this.peak
      this.reset()
      return { held: 0, pulse }
    }
    return { held: this.held ? intensity || this.peak * 0.65 : 0, pulse: 0 }
  }

  reset() {
    this.beganAt = -Infinity
    this.lastSoundAt = -Infinity
    this.peak = 0
    this.held = false
  }
}
