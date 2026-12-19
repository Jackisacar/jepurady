import { useRef, useState } from 'react'
import type { Game } from '../types'
import { Icon } from './Icon'

interface Props {
  games: Game[]
  error: string
  onNew: () => void
  onSample: () => void
  onOpen: (id: string) => void
  onHost: (id: string) => void
  onDuplicate: (id: string) => void
  onExport: (id: string) => void
  onDelete: (id: string) => void
  onImport: (file: File) => void
}

const count = (g: Game) => g.rounds.reduce((n, r) => n + r.categories.reduce((m, c) => m + c.clues.length, 0), 0)

export function Library(p: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  return (
    <div
      className={'library' + (over ? ' dragging' : '')}
      onDragOver={(e) => { if (Array.from(e.dataTransfer.types).includes('Files')) { e.preventDefault(); setOver(true) } }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { setOver(false); const f = e.dataTransfer.files[0]; if (f) { e.preventDefault(); p.onImport(f) } }}
    >
      <header className="hero">
        <h1><span className="logo">J</span>epurady</h1>
        <p>Build trivia games with real math and images. Host them from any browser.</p>
        <div className="row wrap">
          <button className="btn primary" onClick={p.onNew}>+ New game</button>
          <button className="btn" onClick={p.onSample}>Try the sample game</button>
          <button className="btn" onClick={() => input.current?.click()}>Import JSON…</button>
          <input ref={input} type="file" accept="application/json,.json" hidden aria-label="Import game file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) p.onImport(f) }} />
        </div>
        {p.error && <p className="error banner" role="alert">{p.error}</p>}
      </header>
      <section aria-label="Saved games">
        <h2>Your games</h2>
        {p.games.length === 0 && <p className="muted">No games yet. Create one, load the sample, or drop an exported .json file here.</p>}
        <div className="game-grid">
          {[...p.games].sort((a, b) => b.updatedAt - a.updatedAt).map((g) => (
            <article key={g.id} className="card game-card">
              <h3>{g.title || 'Untitled game'}</h3>
              <p className="muted">{g.rounds.length} round{g.rounds.length === 1 ? '' : 's'} · {count(g)} clues{g.finals.length ? ` · ${g.finals.length} final` : ''}</p>
              <p className="muted small-text">Edited {new Date(g.updatedAt).toLocaleString()}</p>
              <div className="row wrap">
                <button className="btn primary small" onClick={() => p.onHost(g.id)}><Icon name="play" size={13} /> Host</button>
                <button className="btn small" onClick={() => p.onOpen(g.id)}>Edit</button>
                <button className="btn small" onClick={() => p.onDuplicate(g.id)}>Duplicate</button>
                <button className="btn small" onClick={() => p.onExport(g.id)}>Export</button>
                <button className="btn small danger-btn" onClick={() => window.confirm(`Delete "${g.title}"? This cannot be undone.`) && p.onDelete(g.id)}>Delete</button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}
