export function MainMenu({ play }: { play: () => void }) {
  return (
    <main className="title overlay" aria-labelledby="echo-title">
      <div className="sweep" aria-hidden="true"><i /><i /><i /><i /><i /></div>
      <div className="title-content">
        <h1 id="echo-title">ECHO</h1>
        <p className="tagline">Sound is your only light.<br />Silence is your only protection.</p>
        <button className="primary" onClick={play}>Enter the facility <span aria-hidden="true">↗</span></button>
      </div>
      <p className="title-footer">Desktop · Headphones recommended</p>
    </main>
  )
}
