"use client";
import { useEffect, useRef } from 'react'
import { liveState } from '../engine/liveState'

/**
 * Bottom-left "not-really-a-map": a small dark canvas where the player's
 * position appears as a splash of echo-coloured dots (the same cyan family
 * the game's pulses use), with red dot clusters for nearby threats.
 * Deliberately vague — a quick impression, not a precise chart.
 */

// Walkable interior bounds (world units) → minimap transform.
// Covers the expanded west wing, machinery hall and northern rooms.
const WORLD = { minX: -12, maxX: 8, minZ: -22, maxZ: 7 }

const CYAN = [98, 229, 233]
const RED = [255, 59, 79]

/** Persistent per-dot state so the splash drifts and fades like an echo. */
interface SplashDot {
  x: number; y: number
  vx: number; vy: number
  r: number; alpha: number; decay: number
  color: readonly number[]
}

export function Minimap() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const W = 150, H = 110
    canvas.width = W
    canvas.height = H

    const playerDots: SplashDot[] = []
    const monsterDots: SplashDot[] = []
    let raf = 0
    let lastSpawn = 0
    let lastSpawnPos = { x: -1, y: -1 }

    const toScreen = (x: number, z: number) => ({
      x: ((x - WORLD.minX) / (WORLD.maxX - WORLD.minX)) * W,
      y: ((z - WORLD.minZ) / (WORLD.maxZ - WORLD.minZ)) * H,
    })

    function spawn(dots: SplashDot[], cx: number, cy: number, color: readonly number[], count: number, spread: number) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2
        const dist = Math.random() * spread
        dots.push({
          x: cx + Math.cos(a) * dist,
          y: cy + Math.sin(a) * dist,
          vx: (Math.random() - 0.5) * 0.25,
          vy: (Math.random() - 0.5) * 0.25,
          r: 0.6 + Math.random() * 1.1,
          alpha: 0.45 + Math.random() * 0.45,
          decay: 0.004 + Math.random() * 0.006,
          color,
        })
      }
    }

    function draw(now: number) {
      if (!ctx) return
      ctx.clearRect(0, 0, W, H)

      // Feed new dots at the player's live position — a moving splash of
      // colour that follows you around the frame.
      const p = liveState.player
      const ps = toScreen(p.x, p.z)
      const moving = lastSpawnPos.x < 0
        || Math.hypot(ps.x - lastSpawnPos.x, ps.y - lastSpawnPos.y) > 0.6
      if (now - lastSpawn > (moving ? 90 : 300)) {
        lastSpawn = now
        lastSpawnPos = { x: ps.x, y: ps.y }
        spawn(playerDots, ps.x, ps.y, CYAN, 2, 5)
      }

      // Threat splashes — only monsters within the frame, red intensity
      // scaled by proximity.
      for (const m of liveState.monsters) {
        if (m.threat <= 0.02) continue
        const ms = toScreen(m.x, m.z)
        if (ms.x < -8 || ms.x > W + 8 || ms.y < -8 || ms.y > H + 8) continue
        spawn(monsterDots, ms.x, ms.y, RED, 1 + Math.round(m.threat * 2), 3)
      }

      // Render + decay.
      const render = (dots: SplashDot[]) => {
        for (let i = dots.length - 1; i >= 0; i--) {
          const d = dots[i]!
          if (d.alpha <= 0.02) { dots.splice(i, 1); continue }
          const [r, g, b] = d.color
          ctx.beginPath()
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2)
          ctx.fillStyle = `rgba(${r},${g},${b},${d.alpha.toFixed(3)})`
          ctx.fill()
          d.x += d.vx; d.y += d.vy
          d.alpha -= d.decay
        }
      }
      render(playerDots)
      render(monsterDots)

      // Cap populations.
      if (playerDots.length > 400) playerDots.splice(0, playerDots.length - 400)
      if (monsterDots.length > 260) monsterDots.splice(0, monsterDots.length - 260)

      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <div className="minimap" aria-hidden="true">
      <canvas ref={ref} className="minimap-canvas" />
    </div>
  )
}
