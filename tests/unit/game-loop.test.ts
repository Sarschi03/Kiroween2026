import { afterEach, describe, expect, it, vi } from 'vitest'
import { GameLoop } from '../../src/engine/GameLoop'

afterEach(() => vi.unstubAllGlobals())

describe('fixed-step simulation', () => {
  it('bounds catch-up and resets elapsed time when paused', () => {
    const frames = new Map<number, FrameRequestCallback>()
    let id = 0
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      frames.set(++id, callback)
      return id
    })
    vi.stubGlobal('cancelAnimationFrame', (handle: number) => frames.delete(handle))
    function frame(time: number) {
      const callback = frames.get(id)!
      frames.delete(id)
      callback(time)
    }

    const update = vi.fn()
    const draw = vi.fn()
    const loop = new GameLoop(update, draw)
    loop.start()
    loop.start()
    expect(frames.size).toBe(1)
    frame(100)
    frame(110)
    expect(update).not.toHaveBeenCalled()
    frame(125)
    expect(update).toHaveBeenCalledExactlyOnceWith(1 / 60)
    frame(5_125)
    expect(update).toHaveBeenCalledTimes(7)
    expect(draw).toHaveBeenCalledTimes(4)
    loop.stop()
    expect(frames.size).toBe(0)
    loop.start()
    frame(10_125)
    expect(update).toHaveBeenCalledTimes(7)
    loop.stop()
  })
})
