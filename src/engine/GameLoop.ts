export class GameLoop {
  private frame = 0
  private previous: number | undefined
  private accumulator = 0
  private readonly step = 1 / 60

  constructor(private readonly update: (dt: number) => void, private readonly draw: (elapsed: number) => void) {}

  start() {
    if (!this.frame) this.frame = requestAnimationFrame(this.tick)
  }

  stop() {
    cancelAnimationFrame(this.frame)
    this.frame = 0
    this.previous = undefined
    this.accumulator = 0
  }

  private readonly tick = (now: number) => {
    const elapsed = this.previous === undefined ? 0 : (now - this.previous) / 1000
    this.previous = now
    this.accumulator += Math.min(0.1, elapsed)
    while (this.accumulator >= this.step) {
      this.accumulator -= this.step
      this.update(this.step)
      if (!this.frame) return
    }
    this.draw(elapsed)
    this.frame = requestAnimationFrame(this.tick)
  }
}
