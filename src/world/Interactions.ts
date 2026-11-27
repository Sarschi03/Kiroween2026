import { segmentBlocked } from '../player/Collision'
import { controlPanelBlock, occluders } from './Level'
import type { Point } from './Level'

const panelOrigin: Point = {
  x: controlPanelBlock.min.x - 0.12,
  y: 1.05,
  z: (controlPanelBlock.min.z + controlPanelBlock.max.z) / 2,
}

export function accessibleControlPanel(player: Point): Point | undefined {
  const distance = Math.hypot(player.x - panelOrigin.x, player.y - panelOrigin.y, player.z - panelOrigin.z)
  if (distance <= 2 && !segmentBlocked(player, panelOrigin, occluders)) return panelOrigin
}
