import { maxHearts } from './world/Objectives'
import { useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { GameEngine } from './engine/GameEngine'
import { useSession } from './store/session'
import { HUD } from './ui/HUD'
import { MainMenu } from './ui/MainMenu'
import menu from './ui/MainMenu.module.css'
import { Settings } from './ui/Settings'

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const engine = useRef<GameEngine | null>(null)
  const resumeButton = useRef<HTMLButtonElement>(null)
  const mode = useSession((state) => state.mode)
  const stats = useSession((state) => state.stats)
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
      {mode === 'title' && <MainMenu play={() => useSession.getState().setMode('microphone')} />}
      {mode === 'microphone' && (
        <main className="overlay pause microphone-choice" aria-labelledby="microphone-title">
          <div className="pause-content">
            <h1 id="microphone-title">Use your microphone?</h1>
            <p>Make sound to reveal your surroundings, or press Space to scan.</p>
            <div className="pause-actions">
              <button className={menu.playBtn} autoFocus onClick={(event) => {
                useSession.getState().setSettings({ micEnabled: false })
                start(event)
              }}>Play without microphone</button>
              <button className={menu.playBtn} onClick={(event) => {
                useSession.getState().setSettings({ micEnabled: true })
                start(event)
              }}>Use microphone</button>
            </div>
          </div>
        </main>
      )}
      {mode === 'playing' && <HUD />}
      {(mode === 'victory' || mode === 'dead') && (
        <main className="overlay pause ending" aria-labelledby="victory-title">
          <div className="pause-content">
            <h1 id="victory-title">{mode === 'victory' ? 'You escaped' : 'You were caught'}</h1>
            {stats && (
              <dl className="run-stats">
                <dt>Time</dt><dd>{Math.floor(stats.seconds / 60)}m {stats.seconds % 60}s</dd>
                <dt>Scans sent</dt><dd>{stats.scans}</dd>
                <dt>Hits taken</dt><dd>{stats.hits}</dd>
                <dt>Hearts left</dt><dd>{stats.hearts} / {maxHearts}</dd>
              </dl>
            )}
            <div className="pause-actions">
              <button className={menu.playBtn} autoFocus onClick={start}>New run</button>
              <button className={menu.playBtn} onClick={leave}>Main menu</button>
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
              <button className={menu.playBtn} ref={resumeButton} onClick={(event) => engine.current?.resume(event.detail > 0)}>Resume</button>
              <button className={menu.playBtn} onClick={start}>Restart</button>
              <button className={menu.playBtn} onClick={leave}>Main menu</button>
            </div>
          </div>
        </main>
      )}
      {error && <p className="error" role="alert">The facility could not start. Enable WebGL 2 or try a different desktop browser.</p>}
    </div>
  )
}
