import { useState } from 'react'
import { move, newCategory, newClue, newFinal, newRound } from '../lib/model'
import type { Content, Game } from '../types'
import { RichEditor } from './RichEditor'

type Sel = { kind: 'round'; id: string } | { kind: 'final'; id: string }

interface Props {
  game: Game
  saving: boolean
  update: (fn: (g: Game) => void) => void
  onExit: () => void
  onHost: () => void
  onExport: () => void
}

const snippet = (c: Content) => {
  const t = c.find((b) => b.type === 'text' && b.text.trim())
  const s = t && t.type === 'text' ? t.text.replace(/\s+/g, ' ').trim() : c.some((b) => b.type === 'image') ? '(image)' : ''
  return s.length > 46 ? s.slice(0, 44) + '…' : s || '(empty)'
}
const ok = (m: string) => window.confirm(m)

export function Editor({ game, saving, update, onExit, onHost, onExport }: Props) {
  const [sel, setSel] = useState<Sel>(() => (game.rounds[0] ? { kind: 'round', id: game.rounds[0].id } : { kind: 'final', id: game.finals[0]?.id ?? '' }))
  const [clueId, setClueId] = useState<string | null>(null)

  const round = sel.kind === 'round' ? game.rounds.find((r) => r.id === sel.id) : undefined
  const final = sel.kind === 'final' ? game.finals.find((f) => f.id === sel.id) : undefined
  const clueLoc = clueId && round ? round.categories.flatMap((c) => c.clues.map((k) => ({ c, k }))).find((x) => x.k.id === clueId) : undefined

  return (
    <div className="editor">
      <header className="topbar">
        <button className="btn" onClick={onExit}>← Games</button>
        <input className="title-input" aria-label="Game title" value={game.title} onChange={(e) => update((g) => void (g.title = e.target.value))} />
        <span className="status" aria-live="polite">{saving ? 'Saving…' : 'All changes saved'}</span>
        <button className="btn" onClick={onExport}>Export JSON</button>
        <button className="btn primary" onClick={onHost}>▶ Host this game</button>
      </header>
      <div className="editor-body">
        <nav className="outline" aria-label="Rounds">
          <h2>Rounds</h2>
          {game.rounds.map((r, i) => (
            <div key={r.id} className={'nav-item' + (sel.kind === 'round' && sel.id === r.id ? ' active' : '')}>
              <button className="nav-name" onClick={() => { setSel({ kind: 'round', id: r.id }); setClueId(null) }}>{r.name || 'Untitled round'}</button>
              <span className="btn-group">
                <button className="icon" aria-label={`Move ${r.name} up`} disabled={i === 0} onClick={() => update((g) => move(g.rounds, i, -1))}>↑</button>
                <button className="icon" aria-label={`Move ${r.name} down`} disabled={i === game.rounds.length - 1} onClick={() => update((g) => move(g.rounds, i, 1))}>↓</button>
                <button className="icon danger" aria-label={`Delete ${r.name}`} onClick={() => ok(`Delete "${r.name}" and everything in it?`) && update((g) => void g.rounds.splice(i, 1))}>✕</button>
              </span>
            </div>
          ))}
          <button className="btn small block-btn" onClick={() => { const r = newRound(`Round ${game.rounds.length + 1}`); update((g) => void g.rounds.push(r)); setSel({ kind: 'round', id: r.id }); setClueId(null) }}>+ Add round</button>
          <h2>Final rounds</h2>
          {game.finals.map((f, i) => (
            <div key={f.id} className={'nav-item' + (sel.kind === 'final' && sel.id === f.id ? ' active' : '')}>
              <button className="nav-name" onClick={() => { setSel({ kind: 'final', id: f.id }); setClueId(null) }}>Final: {f.category || 'untitled'}</button>
              <span className="btn-group">
                <button className="icon" aria-label="Move final up" disabled={i === 0} onClick={() => update((g) => move(g.finals, i, -1))}>↑</button>
                <button className="icon" aria-label="Move final down" disabled={i === game.finals.length - 1} onClick={() => update((g) => move(g.finals, i, 1))}>↓</button>
                <button className="icon danger" aria-label="Delete final round" onClick={() => ok('Delete this final round?') && update((g) => void g.finals.splice(i, 1))}>✕</button>
              </span>
            </div>
          ))}
          <button className="btn small block-btn" onClick={() => { const f = newFinal(); update((g) => void g.finals.push(f)); setSel({ kind: 'final', id: f.id }); setClueId(null) }}>+ Add final round</button>
        </nav>

        {round && (
          <main className="structure">
            <div className="row">
              <label className="grow"><span className="field-label">Round name</span>
                <input value={round.name} onChange={(e) => update((g) => void (g.rounds.find((r) => r.id === round.id)!.name = e.target.value))} />
              </label>
              <button className="btn" onClick={() => update((g) => void g.rounds.find((r) => r.id === round.id)!.categories.push(newCategory(`Category ${round.categories.length + 1}`)))}>+ Add category</button>
            </div>
            {round.categories.length === 0 && <p className="muted">No categories yet. Add one to start.</p>}
            <div className="cat-list">
              {round.categories.map((cat, ci) => {
                const R = (g: Game) => g.rounds.find((r) => r.id === round.id)!
                const C = (g: Game) => R(g).categories.find((c) => c.id === cat.id)!
                return (
                  <section key={cat.id} className="card cat">
                    <div className="row">
                      <input className="grow" aria-label="Category name" value={cat.name} onChange={(e) => update((g) => void (C(g).name = e.target.value))} />
                      <span className="btn-group">
                        <button className="icon" aria-label={`Move ${cat.name} earlier`} disabled={ci === 0} onClick={() => update((g) => move(R(g).categories, ci, -1))}>↑</button>
                        <button className="icon" aria-label={`Move ${cat.name} later`} disabled={ci === round.categories.length - 1} onClick={() => update((g) => move(R(g).categories, ci, 1))}>↓</button>
                        <button className="icon danger" aria-label={`Delete ${cat.name}`} onClick={() => ok(`Delete category "${cat.name}" and its ${cat.clues.length} clues?`) && update((g) => void R(g).categories.splice(ci, 1))}>✕</button>
                      </span>
                    </div>
                    <ul className="clue-list">
                      {cat.clues.map((k, ki) => (
                        <li key={k.id} className={k.id === clueId ? 'active' : ''}>
                          <input className="value-input" type="number" aria-label={`Point value of clue ${ki + 1} in ${cat.name}`} value={Number.isFinite(k.value) ? k.value : ''}
                            onChange={(e) => update((g) => void (C(g).clues.find((x) => x.id === k.id)!.value = e.target.value === '' ? 0 : Number(e.target.value)))} />
                          <button className="clue-pick" onClick={() => setClueId(k.id)} aria-label={`Edit clue ${ki + 1} in ${cat.name}`}>{snippet(k.question)}</button>
                          <span className="btn-group">
                            <button className="icon" aria-label="Move clue up" disabled={ki === 0} onClick={() => update((g) => move(C(g).clues, ki, -1))}>↑</button>
                            <button className="icon" aria-label="Move clue down" disabled={ki === cat.clues.length - 1} onClick={() => update((g) => move(C(g).clues, ki, 1))}>↓</button>
                            <button className="icon danger" aria-label="Delete clue" onClick={() => { if (ok('Delete this clue?')) { update((g) => void C(g).clues.splice(ki, 1)); if (clueId === k.id) setClueId(null) } }}>✕</button>
                          </span>
                        </li>
                      ))}
                    </ul>
                    <button className="btn small" onClick={() => {
                      const last = cat.clues[cat.clues.length - 1]?.value ?? 0
                      const k = newClue(last + (cat.clues.length > 1 ? last - cat.clues[cat.clues.length - 2].value : 100) || 100)
                      update((g) => void C(g).clues.push(k)); setClueId(k.id)
                    }}>+ Add clue</button>
                  </section>
                )
              })}
            </div>
          </main>
        )}

        {round && (
          <aside className="clue-panel" aria-label="Clue editor">
            {clueLoc ? (
              <>
                <h2>{clueLoc.c.name} — {clueLoc.k.value}</h2>
                <label><span className="field-label">Point value</span>
                  <input className="value-input" type="number" value={Number.isFinite(clueLoc.k.value) ? clueLoc.k.value : ''}
                    onChange={(e) => update((g) => void (g.rounds.find((r) => r.id === round.id)!.categories.find((c) => c.id === clueLoc.c.id)!.clues.find((x) => x.id === clueLoc.k.id)!.value = e.target.value === '' ? 0 : Number(e.target.value)))} />
                </label>
                <RichEditor label="Clue" content={clueLoc.k.question} onChange={(c) => update((g) => void (g.rounds.find((r) => r.id === round.id)!.categories.find((x) => x.id === clueLoc.c.id)!.clues.find((x) => x.id === clueLoc.k.id)!.question = c))} />
                <RichEditor label="Answer (hidden until the host reveals it)" content={clueLoc.k.answer} onChange={(c) => update((g) => void (g.rounds.find((r) => r.id === round.id)!.categories.find((x) => x.id === clueLoc.c.id)!.clues.find((x) => x.id === clueLoc.k.id)!.answer = c))} />
              </>
            ) : (
              <p className="muted">Choose a clue on the left to edit its text, math, images and answer.</p>
            )}
          </aside>
        )}

        {final && (
          <main className="final-edit">
            <h2>Final round</h2>
            <label><span className="field-label">Category</span>
              <input value={final.category} onChange={(e) => update((g) => void (g.finals.find((f) => f.id === final.id)!.category = e.target.value))} />
            </label>
            <label className="check"><input type="checkbox" checked={final.wagering} onChange={(e) => update((g) => void (g.finals.find((f) => f.id === final.id)!.wagering = e.target.checked))} /> Teams wager points on this round</label>
            {!final.wagering && (
              <label><span className="field-label">Points for a correct answer</span>
                <input className="value-input" type="number" value={final.value} onChange={(e) => update((g) => void (g.finals.find((f) => f.id === final.id)!.value = Number(e.target.value) || 0))} />
              </label>
            )}
            <RichEditor label="Prompt" content={final.prompt} onChange={(c) => update((g) => void (g.finals.find((f) => f.id === final.id)!.prompt = c))} />
            <RichEditor label="Answer" content={final.answer} onChange={(c) => update((g) => void (g.finals.find((f) => f.id === final.id)!.answer = c))} />
          </main>
        )}
        {!round && !final && <main className="structure"><p className="muted">Add a round to get started.</p></main>}
      </div>
    </div>
  )
}
