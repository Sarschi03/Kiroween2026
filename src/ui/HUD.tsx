import { maxHearts } from '../world/Objectives'
import { useSession } from '../store/session'
import { MicLevel } from './MicLevel'
import { Minimap } from './Minimap'

export function HUD() {
  const pulseCount = useSession((state) => state.pulseCount)
  const area = useSession((state) => state.area)
  const micEnabled = useSession((state) => state.micEnabled)
  const micStatus = useSession((state) => state.micStatus)
  const awareness = useSession((state) => state.awareness)
  const noise = useSession((state) => state.noise)
  const hearts = useSession((state) => state.hearts)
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
        <div className="hearts" role="meter" aria-label="Hearts" aria-valuemin={0} aria-valuemax={maxHearts}
          aria-valuenow={hearts} aria-valuetext={`${hearts} of ${maxHearts} hearts`}>
          {Array.from({ length: maxHearts }, (_, index) =>
            <span key={index} aria-hidden="true" data-filled={index < hearts}>?</span>)}
        </div>
        {micEnabled && (micStatus === 'listening' || micStatus === 'calibrating') &&
          <label>Emitted noise <meter min="0" max="1" value={noise} aria-label="Noise intensity" /></label>}
        {micEnabled && <MicLevel />}
      </div>
      <Minimap />
    </div>
  )
}
