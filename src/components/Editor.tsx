import { useState } from 'react'
import { move, newCategory, newClue, newFinal, newRound } from '../lib/model'
import type { Category, Clue, Game } from '../types'
import { ClueEditor } from './ClueEditor'
import { Icon } from './Icon'
import { RichEditor } from './RichEditor'

type Sel = { kind: 'round'; id: string } | { kind: 'final'; id: string }
interface Open { catId: string; clue: Clue; isNew: boolean }

interface Props {
  game: Game
  saving: boolean
  update: (fn: (g: Game) => void) => void
  onExit: () => void
  onHost: () => void
  onExport: () => void
}

const preview = (c: Clue['question']) => {
  const t = c.find((b) => b.type === 'text' && b.text.trim())
  const s = t && t.type === 'text' ? t.text.replace(/\s+/g, ' ').trim() : c.some((b) => b.type === 'image') ? 'Image' : ''
  return s.length > 60 ? s.slice(0, 58) + '…' : s
}
const ok = (m: string) => window.confirm(m)

/** Next point value: continue the step between the last two clues, default 100. */
function nextValue(cat: Category | undefined): number {
  const c = cat?.clues ?? []
  if (!c.length) return 100
  if (c.length === 1) return c[0].value + 100
  const step = c[c.length - 1].value - c[c.length - 2].value
  return c[c.length - 1].value + (step > 0 ? step : 100)
}

export function Editor({ game, saving, update, onExit, onHost, onExport }: Props) {
  const [sel, setSel] = useState<Sel>(() => (game.rounds[0] ? { kind: 'round', id: game.rounds[0].id } : { kind: 'final', id: game.finals[0]?.id ?? '' }))
  const [open, setOpen] = useState<Open | null>(null)

  const round = sel.kind === 'round' ? game.rounds.find((r) => r.id === sel.id) : undefined
  const final = sel.kind === 'final' ? game.finals.find((f) => f.id === sel.id) : undefined
  const R = (g: Game) => g.rounds.find((r) => r.id === sel.id)!
  const openCat = open && round?.categories.find((c) => c.id === open.catId)

  const addClue = (cat: Category) => setOpen({ catId: cat.id, isNew: true, clue: newClue(nextValue(cat)) })

  const save = (c: Clue, next: boolean) => {
    if (!open || !round || !openCat) return
    const catId = open.catId
    update((g) => {
      const cat = R(g).categories.find((x) => x.id === catId)!
      const i = cat.clues.findIndex((x) => x.id === c.id)
      if (i >= 0) cat.clues[i] = c
      else cat.clues.push(c)
    })
    if (!next) return setOpen(null)
    const idx = openCat.clues.findIndex((x) => x.id === c.id)
    if (idx >= 0 && idx + 1 < openCat.clues.length) setOpen({ catId, isNew: false, clue: openCat.clues[idx + 1] })
    else {
      // last clue in the category: continue with a fresh one, stepping the value
      const tmp: Category = { ...openCat, clues: idx >= 0 ? openCat.clues.map((x) => (x.id === c.id ? c : x)) : [...openCat.clues, c] }
      setOpen({ catId, isNew: true, clue: newClue(nextValue(tmp)) })
    }
  }

  const rows = round ? Math.max(1, ...round.categories.map((c) => c.clues.length)) + 1 : 0
  const dense = (round?.categories.length ?? 0) > 6

  return (
    <div className="editor">
      <header className="topbar">
        <button className="btn" onClick={onExit}><Icon name="back" /> Games</button>
        <input className="title-input" aria-label="Game title" value={game.title} onChange={(e) => update((g) => void (g.title = e.target.value))} />
        <span className="status" aria-live="polite">{saving ? 'Saving…' : 'All changes saved'}</span>
        <button className="btn" onClick={onExport}>Export JSON</button>
        <button className="btn primary" onClick={onHost}><Icon name="play" /> Host this game</button>
      </header>
      <div className="editor-body">
        <nav className="outline" aria-label="Rounds">
          <h2>Rounds</h2>
          {game.rounds.map((r, i) => (
            <div key={r.id} className={'nav-item' + (sel.kind === 'round' && sel.id === r.id ? ' active' : '')}>
              <button className="nav-name" aria-current={sel.kind === 'round' && sel.id === r.id} onClick={() => setSel({ kind: 'round', id: r.id })}>{r.name || 'Untitled round'}</button>
              <span className="btn-group">
                <button className="icon" aria-label={`Move ${r.name} up`} disabled={i === 0} onClick={() => update((g) => move(g.rounds, i, -1))}>↑</button>
                <button className="icon" aria-label={`Move ${r.name} down`} disabled={i === game.rounds.length - 1} onClick={() => update((g) => move(g.rounds, i, 1))}>↓</button>
                <button className="icon danger" aria-label={`Delete ${r.name}`} onClick={() => ok(`Delete "${r.name}" and everything in it?`) && update((g) => void g.rounds.splice(i, 1))}>✕</button>
              </span>
            </div>
          ))}
          <button className="btn small block-btn" onClick={() => { const r = newRound(`Round ${game.rounds.length + 1}`); update((g) => void g.rounds.push(r)); setSel({ kind: 'round', id: r.id }) }}>+ Add round</button>
          <h2>Final rounds</h2>
          {game.finals.map((f, i) => (
            <div key={f.id} className={'nav-item' + (sel.kind === 'final' && sel.id === f.id ? ' active' : '')}>
              <button className="nav-name" onClick={() => setSel({ kind: 'final', id: f.id })}>Final: {f.category || 'untitled'}</button>
              <span className="btn-group">
                <button className="icon" aria-label="Move final up" disabled={i === 0} onClick={() => update((g) => move(g.finals, i, -1))}>↑</button>
                <button className="icon" aria-label="Move final down" disabled={i === game.finals.length - 1} onClick={() => update((g) => move(g.finals, i, 1))}>↓</button>
                <button className="icon danger" aria-label="Delete final round" onClick={() => ok('Delete this final round?') && update((g) => void g.finals.splice(i, 1))}>✕</button>
              </span>
            </div>
          ))}
          <button className="btn small block-btn" onClick={() => { const f = newFinal(); update((g) => void g.finals.push(f)); setSel({ kind: 'final', id: f.id }) }}>+ Add final round</button>
        </nav>

        {round && (
          <main className="edit-board-area">
            <div className="row edit-bar">
              <label className="grow round-name"><span className="field-label">Round name</span>
                <input value={round.name} onChange={(e) => update((g) => void (R(g).name = e.target.value))} />
              </label>
              <button className="btn primary" onClick={() => update((g) => void R(g).categories.push(newCategory(`Category ${round.categories.length + 1}`, [])))}>+ Add category</button>
            </div>
            <p className="muted small-text hint">Click a point tile to edit it. Click a dashed “+ Add question” tile to add one to that category.</p>
            {round.categories.length === 0 && <p className="muted">No categories yet. Add one to start.</p>}
            <div className="board-wrap">
              <div className={'board edit' + (dense ? ' dense' : '')} style={{ gridTemplateColumns: `repeat(${round.categories.length}, minmax(${dense ? 140 : 170}px, 1fr))`, gridTemplateRows: `auto repeat(${rows}, minmax(72px, auto))` }}>
                {round.categories.map((cat, ci) => {
                  const C = (g: Game) => R(g).categories.find((c) => c.id === cat.id)!
                  return (
                    <div key={cat.id} className="cat-edit">
                      <input aria-label="Category name" value={cat.name} placeholder="Category" onChange={(e) => update((g) => void (C(g).name = e.target.value))} />
                      <span className="btn-group cat-tools">
                        <button className="icon" aria-label={`Move ${cat.name} left`} disabled={ci === 0} onClick={() => update((g) => move(R(g).categories, ci, -1))}>←</button>
                        <button className="icon" aria-label={`Move ${cat.name} right`} disabled={ci === round.categories.length - 1} onClick={() => update((g) => move(R(g).categories, ci, 1))}>→</button>
                        <button className="icon danger" aria-label={`Delete ${cat.name}`} onClick={() => ok(`Delete category "${cat.name}" and its ${cat.clues.length} clues?`) && update((g) => void R(g).categories.splice(ci, 1))}>✕</button>
                      </span>
                    </div>
                  )
                })}
                {Array.from({ length: rows }).flatMap((_, r) =>
                  round.categories.map((cat) => {
                    const k = cat.clues[r]
                    if (!k)
                      return (
                        <button key={`${cat.id}-${r}`} className={'tile add' + (r === cat.clues.length ? ' first' : '')} onClick={() => addClue(cat)} aria-label={`Add question to ${cat.name}`}>
                          <span className="plus"><Icon name="plus" size={20} /></span>
                          <span className="add-label">Add question</span>
                        </button>
                      )
                    const empty = !preview(k.question) && !preview(k.answer)
                    return (
                      <button key={k.id} className={'tile edit-tile' + (empty ? ' blank' : '')} onClick={() => setOpen({ catId: cat.id, clue: k, isNew: false })} aria-label={`Edit ${cat.name} for ${k.value}`}>
                        <span className="tile-value">{k.value}</span>
                        <span className="tile-snip">{empty ? 'No question yet' : preview(k.question) || '(no question)'}</span>
                      </button>
                    )
                  }),
                )}
              </div>
            </div>
          </main>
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
        {!round && !final && <main className="edit-board-area"><p className="muted">Add a round to get started.</p></main>}
      </div>

      {open && openCat && round && (
        <ClueEditor
          key={open.clue.id}
          catName={openCat.name}
          clue={open.clue}
          isNew={open.isNew}
          position={{ index: open.isNew ? openCat.clues.length : openCat.clues.findIndex((c) => c.id === open.clue.id), count: openCat.clues.length }}
          onSave={save}
          onClose={() => setOpen(null)}
          onDelete={() => { if (ok('Delete this question?')) { update((g) => { const c = R(g).categories.find((x) => x.id === open.catId)!; c.clues = c.clues.filter((x) => x.id !== open.clue.id) }); setOpen(null) } }}
          onMove={(d) => update((g) => { const c = R(g).categories.find((x) => x.id === open.catId)!; move(c.clues, c.clues.findIndex((x) => x.id === open.clue.id), d) })}
        />
      )}
    </div>
  )
}
