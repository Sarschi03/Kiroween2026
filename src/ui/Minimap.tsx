import { useEffect, useRef } from 'react'
import { liveState } from '../engine/liveState'
import { floors } from '../world/Level'
import { trailRoutes, entranceTrails } from '../world/Forest'

const width = 240
const height = 150
const scale = 3.9
const xAt = (x: number) => 12 + (x + 12) * scale
const yAt = (z: number) => 10 + (z + 26) * scale

export function Minimap() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    let frame = 0
    function draw() {
      if (!ctx) return
      ctx.clearRect(0, 0, width, height)
      ctx.fillStyle = '#30302f'
      for (const tile of floors) {
        const size = tile.size * scale
        ctx.fillRect(xAt(tile.x) - size / 2, yAt(tile.z) - size / 2, size, size)
      }
      ctx.strokeStyle = '#424240'
      ctx.lineWidth = 2
      for (const trail of [...trailRoutes, ...entranceTrails]) {
        ctx.beginPath()
        trail.forEach((point, index) => {
          if (index === 0) ctx.moveTo(xAt(point.x), yAt(point.z))
          else ctx.lineTo(xAt(point.x), yAt(point.z))
        })
        ctx.stroke()
      }
      const { player, heading, objective } = liveState
      if (objective) {
        ctx.fillStyle = '#ff4659'
        ctx.beginPath()
        ctx.arc(xAt(objective.x), yAt(objective.z), 4, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.save()
      ctx.translate(xAt(player.x), yAt(player.z))
      ctx.rotate(-heading)
      ctx.fillStyle = '#fff'
      ctx.beginPath()
      ctx.moveTo(0, -6)
      ctx.lineTo(3.5, 3.5)
      ctx.lineTo(-3.5, 3.5)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
      frame = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <figure className="minimap">
      <canvas ref={ref} width={width} height={height} className="minimap-canvas" aria-label="Facility and forest map" />
      <figcaption><span className="objective-dot" /> Objective</figcaption>
    </figure>
  )
}
