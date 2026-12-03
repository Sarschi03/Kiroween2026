"use client";
import { useEffect, useRef, type MouseEventHandler } from 'react'
import styles from './MainMenu.module.css'
import { sampleSurfaces } from '../rendering/SurfaceSamples'
import { occluders, spawn } from '../world/Level'
import { segmentBlocked } from '../player/Collision'

// ── Constants mirrored from the game ────────────────────────────────────────
const PULSE_SPEED = 18      // world units/s (SoundEvent.pulseSpeed)
const PULSE_FADE = 1.4      // seconds (SoundEvent.pulseFade)
const PULSE_RADIUS = 26     // reveal radius (a bit beyond maxRadius=14 for drama)
const AUTO_INTERVAL = [6000, 6000] as const
/** Global dimmer — the title scene is much subtler than in-game. */
const TITLE_DIM = 0.18

// GLSL mix/smoothstep equivalents.
const mix3 = (a: readonly number[], b: readonly number[], t: number): [number, number, number] => [
  a[0]! + (b[0]! - a[0]!) * t,
  a[1]! + (b[1]! - a[1]!) * t,
  a[2]! + (b[2]! - a[2]!) * t,
]
const smoothstep = (lo: number, hi: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)))
  return t * t * (3 - 2 * t)
}

// Exact port of echo.frag.glsl colour logic (scaled to 0–255).
const EMBER = [255, 46, 15]
const AMBER = [255, 194, 46]
const GREEN = [120, 255, 41]
const CYAN = [33, 232, 255]
const BLUE = [49, 84, 255]
const STRUCT_A = [41, 71, 255]
const STRUCT_B = [74, 125, 255]
const TINT_CYAN = [59, 212, 252]
const CREST_WHITE = [161, 247, 255]
const FOLIAGE_A = [43, 102, 255]
const FOLIAGE_B = [66, 255, 138]
const MARKER_A = [255, 143, 31]
const MARKER_B = [255, 207, 79]

/** Port of routeColor() — floor dots shift hue with distance from the pulse. */
function routeColor(range: number): [number, number, number] {
  let c: [number, number, number] = mix3(EMBER, AMBER, smoothstep(2, 4.3, range))
  c = mix3(c, GREEN, smoothstep(4.3, 6.7, range))
  c = mix3(c, CYAN, smoothstep(6.7, 9.6, range))
  return mix3(c, BLUE, smoothstep(9.6, 12.2, range))
}

/** Exact echo.frag colour for one dot, given its tone, distance and grain. */
function toneColor(tone: number, range: number, grain: number): [number, number, number] {
  let color: [number, number, number]
  if (tone > 2.5) {
    // Markers keep their amber signature — interactive objects.
    color = mix3(MARKER_A, MARKER_B, grain)
    return color
  } else if (tone > 1.5) {
    color = mix3(FOLIAGE_A, FOLIAGE_B, smoothstep(0.28, 0.8, grain))
  } else if (tone > 0.5) {
    // Floor trail: skip the near-field ember/amber entirely — start the
    // ramp at green so the overall read stays cyan like in-game.
    color = routeColor(Math.max(4.4, range) + (grain - 0.5) * 0.64)
  } else {
    color = mix3(STRUCT_A, STRUCT_B, grain)
  }
  // In-game read: everything rides heavily toward the echo cyan.
  return mix3(color, TINT_CYAN, 0.8)
}

interface SceneDot {
  /** Distance from the pulse origin (the camera / player position). */
  d: number
  /** Screen-space position. */
  sx: number; sy: number
  /** Point size in px. */
  size: number
  /** Intensity attenuation over distance (echo shader falloff). */
  attenuation: number
  /** Per-dot decay multiplier — organic fade variance. */
  decay: number
  /** Precomputed in-game colour. */
  color: [number, number, number]
  /** Crest colour (brighter) mixed in while the front passes. */
  crestColor: [number, number, number]
}

/**
 * Projects the real game level (sampled surfaces) from the spawn point's
 * first-person view onto the 2D canvas, exactly like the opening scene:
 * darkness, then an expanding pulse reveals the room, corridor and doorway.
 */
function buildScene(width: number, height: number): SceneDot[] {
  const cam = { x: spawn.x, y: spawn.y, z: spawn.z }
  const focal = (height * 0.689)   // ~72° vertical FOV, like the game camera
  const cx = width / 2
  const cy = height / 2

  const samples = sampleSurfaces(701)

  // Occlusion + front-of-camera + range filter, then project.
  const dots: SceneDot[] = []
  for (const p of samples) {
    const depth = cam.z - p.z                 // forward is -z at yaw 0
    if (depth <= 0.4 || depth > PULSE_RADIUS) continue
    const dx = p.x - cam.x
    const dy = p.y - cam.y
    const d = Math.sqrt(dx * dx + dy * dy + depth * depth)
    if (d > PULSE_RADIUS) continue
    if (segmentBlocked(cam, p, occluders)) continue

    const sx = cx + (dx / depth) * focal
    const sy = cy - (dy / depth) * focal
    if (sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40) continue

    const grain = Math.random()
    const color = toneColor(p.tone, d, grain)
    // waveCrest mixes the dot toward near-white while the front passes.
    const crestColor = mix3(color, CREST_WHITE, 0.32)

    dots.push({
      d,
      sx, sy,
      size: Math.max(0.4, Math.min(1.5, (0.9 / depth) * focal * 0.012 + 0.4)),
      attenuation: 1 - 0.55 * (d / PULSE_RADIUS),
      decay: 0.6 + Math.random() * 0.85,
      color,
      crestColor,
    })
  }

  // Downsample hard — the page stays mainly black, just a taste of the scene.
  const target = 5200
  if (dots.length > target) {
    for (let i = dots.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[dots[i], dots[j]] = [dots[j]!, dots[i]!]
    }
    dots.length = target
  }
  return dots
}

// ── Canvas ──────────────────────────────────────────────────────────────────
function EchoScene() {
  const ref = useRef<HTMLCanvasElement>(null)
  /** When > 0, restart the pulse (set by clicks). */
  const firePulse = useRef(false)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let raf = 0
    let dots: SceneDot[] = []
    let pulseStart = -Infinity
    let nextPulse = performance.now() + 1200

    function resize() {
      if (!canvas) return
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
      dots = buildScene(canvas.width, canvas.height)
    }
    resize()
    window.addEventListener('resize', resize)

    function draw(now: number) {
      if (!canvas || !ctx) return

      // A click fires the pulse immediately, like pressing Space in game.
      if (firePulse.current) {
        firePulse.current = false
        pulseStart = now
      }
      // Otherwise the pulse fires on its own every 5–8.5 s.
      else if (now >= nextPulse) {
        pulseStart = now
        nextPulse = now + AUTO_INTERVAL[0] + Math.random() * (AUTO_INTERVAL[1] - AUTO_INTERVAL[0])
      }

      // t is in SECONDS (dot distances and fade durations are in seconds).
      const t = (now - pulseStart) / 1000
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      // Only render while some dots could still be glowing.
      const maxDuration = PULSE_FADE * 1.45
      if (t >= 0 && t < (PULSE_RADIUS / PULSE_SPEED) + maxDuration) {
        for (const dot of dots) {
          // Echo shader timing: light arrives at distance/speed, then fades.
          const age = t - dot.d / PULSE_SPEED
          if (age < 0) continue
          const duration = PULSE_FADE * dot.decay
          if (age >= duration) continue

          // Envelope: crest on arrival (near-white flash), then a soft trail.
          const e = 1 - age / duration
          const onCrest = age < 0.22 ? 1 - age / 0.22 : 0
          // signalStrength → alpha, exactly like the fragment shader, then dimmed.
          const signal = dot.attenuation * (0.65 * (1 - age / duration) + e * e * 0.47)
          const alpha = Math.min(0.55, Math.pow(Math.max(0, signal), 0.72))
            * (0.85 + 0.34 * onCrest) * TITLE_DIM
          if (alpha < 0.008) continue

          // Use the crest colour while the front passes, base colour after.
          const [r, g, b] = onCrest > 0 ? mix3(dot.color, dot.crestColor, onCrest) : dot.color
          ctx.beginPath()
          ctx.arc(dot.sx, dot.sy, dot.size * (0.75 + e * 0.35), 0, Math.PI * 2)
          ctx.fillStyle = `rgba(${r.toFixed(0)},${g.toFixed(0)},${b.toFixed(0)},${alpha.toFixed(3)})`
          ctx.fill()
        }
      }

      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [])

  function handleClick() {
    // Re-trigger the pulse from the camera, like pressing Space in game.
    firePulse.current = true
  }

  return <canvas ref={ref} className={styles.dotCanvas} onClick={handleClick} aria-hidden="true" />
}

// ── Menu component ──────────────────────────────────────────────────────────
export function MainMenu({ play }: { play: MouseEventHandler<HTMLButtonElement> }) {
  return (
    <main className={styles.menu} aria-labelledby="game-title">
      <EchoScene />
      <div className={styles.content}>
        <p className={styles.eyebrow}>Kiroween 2026</p>
        <h1 id="game-title" className={styles.title}>HEARD</h1>
        <p className={styles.tagline}>
          Sound is your only light.<br />
          Silence is your only protection.
        </p>
        <button className={styles.playBtn} onClick={play}>
          Enter
        </button>
      </div>
      <p className={styles.footnote}>Desktop · Headphones recommended</p>
    </main>
  )
}
