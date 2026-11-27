import { useSession } from '../store/session'

export function HUD() {
  const pulseCount = useSession((state) => state.pulseCount)
  const area = useSession((state) => state.area)
  return (
    <div className="hud">
      <div className="reticle" aria-hidden="true" />
      <div className="hud-controls">
        <span><kbd>WASD</kbd> Move</span>
        <span><kbd>↔ ↑ ↓</kbd> Look or click for mouse</span>
        <span><kbd>Space</kbd> Pulse</span>
        <span><kbd>E</kbd> Use panel</span>
        <span><kbd>Esc</kbd> Pause</span>
      </div>
      <div className="location" aria-live="polite">{area}</div>
      <div className="readout" role="status">
        {pulseCount === 0 ? 'Send a pulse to find the corridor.' : `Pulses sent · ${pulseCount}`}
      </div>
    </div>
  )
}
