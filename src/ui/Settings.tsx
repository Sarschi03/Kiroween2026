import { useSession } from '../store/session'

export function Settings() {
  const sensitivity = useSession((state) => state.sensitivity)
  const volume = useSession((state) => state.volume)
  const reducedMotion = useSession((state) => state.reducedMotion)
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
      <label className="checkbox"><input type="checkbox" checked={reducedMotion}
        onChange={(event) => setSettings({ reducedMotion: event.target.checked })} /> Reduce interface motion</label>
    </fieldset>
  )
}
