import { useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { GameEngine } from './engine/GameEngine'
import { useSession } from './store/session'
import { HUD } from './ui/HUD'
import { MainMenu } from './ui/MainMenu'
import { Settings } from './ui/Settings'

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const engine = useRef<GameEngine | null>(null)
  const resumeButton = useRef<HTMLButtonElement>(null)
  const mode = useSession((state) => state.mode)
  const reducedMotion = useSession((state) => state.reducedMotion)
  const [error, setError] = useState(false)

  useEffect(() => () => {
    engine.current?.dispose()
    engine.current = null
    useSession.getState().setMode('title')
  }, [])
  useEffect(() => {
    if (mode === 'playing') canvas.current?.focus()
    if (mode === 'paused') resumeButton.current?.focus()
  }, [mode])

  function start(event: MouseEvent<HTMLButtonElement>) {
    if (!canvas.current) return
    engine.current?.dispose()
    engine.current = null
    useSession.getState().clearPulses()
    try {
      engine.current = new GameEngine(canvas.current)
      engine.current.resume(event.detail > 0)
      setError(false)
    } catch (error) {
      console.error('ECHO could not initialize', error)
      useSession.getState().setMode('title')
      setError(true)
    }
  }

  function leave() {
    engine.current?.dispose()
    engine.current = null
    useSession.getState().setMode('title')
  }

  return (
    <div className={`stage${mode === 'title' ? '' : ' title-active'}`} data-reduced-motion={reducedMotion}>
      <canvas className="view" ref={canvas} tabIndex={mode === 'playing' ? 0 : -1} aria-label="HEARD facility viewport" />
      {mode === 'title' && <MainMenu play={start} />}
      {mode === 'playing' && <HUD />}
      {mode === 'victory' && (
        <main className="overlay pause" aria-labelledby="victory-title">
          <div className="pause-content">
            <p>RECOVERY COMPLETE</p>
            <h1 id="victory-title">Kiro delivered</h1>
            <p>You carried the signal to the forest extraction dock.</p>
            <div className="pause-actions">
              <button className="primary" autoFocus onClick={start}>New run</button>
              <button onClick={leave}>Main menu</button>
            </div>
          </div>
        </main>
      )}
      {mode === 'paused' && (
        <main className="overlay pause" aria-labelledby="pause-title">
          <div className="pause-content">
            <h1 id="pause-title">Paused</h1>
            <Settings />
            <div className="pause-actions">
              <button className="primary" ref={resumeButton} onClick={(event) => engine.current?.resume(event.detail > 0)}>Resume</button>
              <button onClick={start}>Restart</button>
              <button onClick={leave}>Main menu</button>
            </div>
          </div>
        </main>
      )}
      {error && <p className="error" role="alert">The facility could not start. Enable WebGL 2 or try a different desktop browser.</p>}
      <div className="scanlines" aria-hidden="true" />
    </div>
  )
}
