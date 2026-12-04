import { useSession } from '../store/session'

export function MicLevel() {
  const status = useSession((state) => state.micStatus)
  const level = useSession((state) => state.micLevel)
  if (status === 'off') return null
  return (
    <div className="mic-level">
      {status === 'listening'
        ? <label>Mic input <meter min={0} max={1} value={level} aria-label="Microphone input level" /></label>
        : <span>{status === 'requesting' ? 'Waiting for microphone permission' : 'Calibrating - stay quiet'}</span>}
    </div>
  )
}
