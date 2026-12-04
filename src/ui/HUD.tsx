import { useSession } from '../store/session'
import { MicLevel } from './MicLevel'
import { Minimap } from './Minimap'

export function HUD() {
  const pulseCount = useSession((state) => state.pulseCount)
  const area = useSession((state) => state.area)
  const micEnabled = useSession((state) => state.micEnabled)
  const awareness = useSession((state) => state.awareness)
  const noise = useSession((state) => state.noise)
  const health = useSession((state) => state.health)
  const mission = useSession((state) => state.mission)
  return (
    <div className="hud">
      <div className="reticle" aria-hidden="true" />
      <div className="hud-controls">
        <span><kbd>WASD</kbd> Move</span>
        <span><kbd>Mouse</kbd> Look</span>
        <span><kbd>Space</kbd> Pulse</span><span><kbd>C</kbd> Move quietly</span>
        <span><kbd>Esc</kbd> {micEnabled ? 'Pause' : 'Pause / enable mic'}</span>
        <span><kbd>E</kbd> Interact</span>
      </div>
      {area !== 'Facility' && <div className="location">{area}</div>}
      <div className="mission" aria-label="Delivery objective">
        <p>{mission}</p>
      </div>
      <div className="readout" role="status">
        {pulseCount > 0 && `Pulses sent · ${pulseCount}`}
      </div>
      <div className="awareness" data-alert={awareness !== 'Undetected'}>
        <span aria-live="polite">{awareness}</span>
        <label>Health <meter min="0" max="100" low={30} value={health} aria-label="Health" /> {health}%</label>
        <label>Emitted noise <meter min="0" max="1" value={noise} aria-label="Noise intensity" /></label>
        {micEnabled && <MicLevel />}
      </div>
      <Minimap />
    </div>
  )
}
