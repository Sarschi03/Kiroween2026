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
    const background = document.createElement('canvas')
    background.width = width
    background.height = height
    const map = background.getContext('2d')
    if (!map) return
    map.fillStyle = '#30302f'
    for (const tile of floors) {
      const size = tile.size * scale
      map.fillRect(xAt(tile.x) - size / 2, yAt(tile.z) - size / 2, size, size)
    }
    map.strokeStyle = '#424240'
    map.lineWidth = 2
    for (const trail of [...trailRoutes, ...entranceTrails]) {
      map.beginPath()
      trail.forEach((point, index) => {
        if (index === 0) map.moveTo(xAt(point.x), yAt(point.z))
        else map.lineTo(xAt(point.x), yAt(point.z))
      })
      map.stroke()
    }
    let frame = 0
    let previous: typeof liveState | undefined
    function draw() {
      if (!ctx) return
      frame = requestAnimationFrame(draw)
      const { player, heading, objective } = liveState
      if (previous?.player.x === player.x && previous.player.z === player.z
        && previous.heading === heading && previous.objective === objective) return
      previous = { player, heading, objective }
      ctx.clearRect(0, 0, width, height)
      ctx.drawImage(background, 0, 0)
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
