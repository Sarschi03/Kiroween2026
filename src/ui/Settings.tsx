import { useSession } from '../store/session'
import { MicLevel } from './MicLevel'

export function Settings() {
  const sensitivity = useSession((state) => state.sensitivity)
  const volume = useSession((state) => state.volume)
  const reducedMotion = useSession((state) => state.reducedMotion)
  const micSensitivity = useSession((state) => state.micSensitivity)
  const micEnabled = useSession((state) => state.micEnabled)
  const micError = useSession((state) => state.micError)
  const setSettings = useSession((state) => state.setSettings)
  return (
    <fieldset className="settings">
      <legend>Settings</legend>
      <label>Mouse sensitivity
        <input type="range" min="0.2" max="2" step="0.1" value={sensitivity}
          onChange={(event) => setSettings({ sensitivity: event.target.valueAsNumber })} />
      </label>
      <label>Master volume
        <input type="range" min="0" max="1" step="0.05" value={volume}
          onChange={(event) => setSettings({ volume: event.target.valueAsNumber })} />
      </label>
      <label className="checkbox">
        <input
          type="checkbox"
          checked={micEnabled}
          onChange={(event) => setSettings({ micEnabled: event.target.checked })}
        />
        {' '}Voice input — louder sounds reveal more
      </label>
      {micEnabled && <>
        <label>Mic sensitivity
          <input type="range" min="0.7" max="1.6" step="0.05" value={micSensitivity}
            onChange={(event) => setSettings({ micSensitivity: event.target.valueAsNumber })} />
        </label>
        <MicLevel />
      </>}
      {micError === 'denied' && (
        <p className="mic-error">Microphone permission denied. Use <kbd>Space</kbd> instead.</p>
      )}
      {micError === 'unsupported' && (
        <p className="mic-error">Microphone not supported in this browser. Use <kbd>Space</kbd> instead.</p>
      )}
      <label className="checkbox">
        <input type="checkbox" checked={reducedMotion}
          onChange={(event) => setSettings({ reducedMotion: event.target.checked })} />
        {' '}Reduce interface motion
      </label>
    </fieldset>
  )
}
