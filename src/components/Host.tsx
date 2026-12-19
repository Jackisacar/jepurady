import { useEffect, useRef, useState, type FormEvent } from 'react'
import { uid } from '../lib/ids'
import { addEntry, clueEntry, emptySession, finalEntry, scoreOf, teamName, undoLast } from '../lib/scoring'
import { loadSession, saveSession } from '../lib/storage'
import type { Category, Clue, FinalRound, FinalState, Game, Session } from '../types'
import { Icon } from './Icon'
import { RichView } from './MathText'

const fmt = (n: number) => (n < 0 ? '−' : '') + Math.abs(n).toLocaleString('en-US')
const signed = (n: number) => (n >= 0 ? '+' : '−') + Math.abs(n).toLocaleString('en-US')

export function Host({ game, onExit }: { game: Game; onExit: () => void }) {
  const [session, setSession] = useState<Session | null>(null)
  const ref = useRef<Session | null>(null)

  useEffect(() => {
    let live = true
    loadSession(game.id).then((s) => {
      if (!live) return
      ref.current = s ?? emptySession(game.id)
      setSession(ref.current)
    })
    return () => { live = false }
  }, [game.id])

  /** Single write path: always reads the latest session so rapid clicks cannot score twice. */
  const apply = (fn: (s: Session) => Session) => {
    if (!ref.current) return
    const next = fn(ref.current)
    if (next === ref.current) return
    ref.current = next
    setSession(next)
    void saveSession(next)
  }

  const [open, setOpen] = useState<{ round: string; cat: string; clue: string } | null>(null)
  const [drawer, setDrawer] = useState(false)
  const [drawerTeam, setDrawerTeam] = useState('')

  if (!session) return <div className="host"><p className="muted pad">Loading…</p></div>

  const stages = [...game.rounds.map((r) => ({ id: r.id, label: r.name || 'Round' })), ...game.finals.map((f, i) => ({ id: f.id, label: game.finals.length > 1 ? `Final ${i + 1}` : 'Final' }))]
  const stageId = stages.find((s) => s.id === session.stage)?.id ?? stages[0]?.id
  const round = game.rounds.find((r) => r.id === stageId)
  const final = game.finals.find((f) => f.id === stageId)
  const openClue = open && (() => {
    const c = game.rounds.find((r) => r.id === open.round)?.categories.find((x) => x.id === open.cat)
    const k = c?.clues.find((x) => x.id === open.clue)
    return c && k ? { c, k } : null
  })()

  const fresh = () => {
    if (!window.confirm('Start a fresh session? Scores, history and board progress reset. Your game stays as authored.')) return
    apply((s) => ({ ...s, played: {}, history: [], finals: {} }))
    setOpen(null)
  }

  return (
    <div className="host">
      <header className="topbar host-top">
        <button className="btn" onClick={onExit}><Icon name="back" /> Exit</button>
        <h1 className="host-title">{game.title}</h1>
        <nav className="stage-tabs" aria-label="Rounds">
          {stages.map((s) => (
            <button key={s.id} className={'tab' + (s.id === stageId ? ' active' : '')} aria-pressed={s.id === stageId} onClick={() => { apply((x) => ({ ...x, stage: s.id })); setOpen(null) }}>{s.label}</button>
          ))}
        </nav>
        <button className="btn" onClick={() => apply((x) => ({ ...x, setupDone: false }))}>Teams ({session.teams.length})</button>
        <button className="btn" onClick={() => setDrawer((d) => !d)} aria-expanded={drawer}>Scoring &amp; history</button>
        <button className="btn" onClick={fresh}>New session</button>
      </header>

      <div className="host-main">
        {round && <Board round={round.categories} played={session.played} onOpen={(c, k) => setOpen({ round: round.id, cat: c.id, clue: k.id })} />}
        {final && <FinalPanel key={final.id} final={final} session={session} apply={apply} />}
        {!round && !final && <p className="muted pad">This game has no rounds.</p>}
        {openClue && (
          <ClueModal key={openClue.k.id} cat={openClue.c} clue={openClue.k} session={session} apply={apply} onClose={() => setOpen(null)} />
        )}
        {drawer && <Drawer key={drawerTeam} initialTeam={drawerTeam} session={session} apply={apply} onClose={() => setDrawer(false)} />}
        {session.setupDone === false && <TeamSetup session={session} apply={apply} />}
      </div>

      <footer className="scorestrip" aria-label="Scoreboard">
        <div className="team-row">
          {session.teams.map((t, i) => (
            <div key={t.id} className="team-score">
              <input
                className="team-name-input"
                aria-label={`Team ${i + 1} name`}
                title={t.name}
                value={t.name}
                onChange={(e) => apply((s) => ({ ...s, teams: s.teams.map((x) => (x.id === t.id ? { ...x, name: e.target.value } : x)) }))}
                onBlur={(e) => { if (!e.target.value.trim()) apply((s) => ({ ...s, teams: s.teams.map((x) => (x.id === t.id ? { ...x, name: `Team ${i + 1}` } : x)) })) }}
              />
              <span className={'score' + (scoreOf(session, t.id) < 0 ? ' neg' : '')} data-testid={`score-${t.name}`}>{fmt(scoreOf(session, t.id))}</span>
              <div className="lectern-actions"><button className="btn small" aria-label={`Adjust score for ${t.name}`} onClick={() => { setDrawerTeam(t.id); setDrawer(true) }}>Adjust</button></div>
            </div>
          ))}
          {session.teams.length === 0 && <span className="muted">No teams yet — use the Teams button.</span>}
        </div>
        <button className="btn undo" disabled={!session.history.length} onClick={() => apply(undoLast)}>
          <Icon name="undo" /> Undo last{session.history.length ? `: ${teamName(session.teams, session.history.at(-1)!.teamId)} ${signed(session.history.at(-1)!.amount)}` : ''}
        </button>
      </footer>
    </div>
  )
}

function Board({ round, played, onOpen }: { round: Category[]; played: Session['played']; onOpen: (c: Category, k: Clue) => void }) {
  if (!round.length) return <p className="muted pad">This round has no categories.</p>
  const rows = Math.max(1, ...round.map((c) => c.clues.length))
  const dense = round.length > 6
  return (
    <div className="board-wrap">
      <div className={'board' + (dense ? ' dense' : '')} style={{ gridTemplateColumns: `repeat(${round.length}, minmax(${dense ? 120 : 150}px, 1fr))`, gridTemplateRows: `auto repeat(${rows}, minmax(64px, 1fr))` }} role="grid">
        {round.map((c) => (
          <div key={c.id} className="cat-head" role="columnheader">{c.name}</div>
        ))}
        {Array.from({ length: rows }).flatMap((_, r) =>
          round.map((c) => {
            const k = c.clues[r]
            if (!k) return <div key={`${c.id}-${r}`} className="tile empty" aria-hidden />
            const done = !!played[k.id]
            return (
              <button key={k.id} className={'tile' + (done ? ' played' : '')} onClick={() => onOpen(c, k)} aria-label={`${c.name} for ${k.value}${done ? ', played' : ''}`}>
                <span className="tile-value">{k.value}</span>
                {done && <span className="tile-badge"><Icon name="check" size={12} /> Played</span>}
              </button>
            )
          }),
        )}
      </div>
    </div>
  )
}

function ClueModal({ cat, clue, session, apply, onClose }: { cat: Category; clue: Clue; session: Session; apply: (f: (s: Session) => Session) => void; onClose: () => void }) {
  const [revealed, setRevealed] = useState(false)
  const closeBtn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    closeBtn.current?.focus()
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])
  const played = !!session.played[clue.id]
  const score = (teamId: string, sign: 1 | -1) =>
    apply((s) => addEntry(s, { teamId, amount: sign * clue.value, kind: sign > 0 ? 'award' : 'deduct', clueId: clue.id, reason: `${cat.name} ${clue.value} — ${sign > 0 ? 'correct' : 'incorrect'}` }))
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={`${cat.name} for ${clue.value}`}>
      <div className="modal-head">
        <span className="modal-cat">{cat.name}</span>
        <span className="modal-value">{clue.value}</span>
        {played && <span className="badge"><Icon name="check" size={12} /> Already played</span>}
        <button ref={closeBtn} className="btn" onClick={onClose}>Back to board</button>
      </div>
      <div className="modal-body">
        <div className="stage-card"><RichView content={clue.question} /></div>
        {revealed && (
          <div className="stage-card answer" aria-live="polite">
            <div className="field-label">Answer</div>
            <RichView content={clue.answer} />
          </div>
        )}
      </div>
      <div className="modal-foot">
        <button className="btn big" onClick={() => setRevealed((r) => !r)}>{revealed ? 'Hide answer' : 'Reveal answer'}</button>
        <div className="award-grid">
          {session.teams.map((t) => {
            const e = clueEntry(session, clue.id, t.id)
            return (
              <div key={t.id} className="award-team">
                <span className="team-name">{t.name}</span>
                {e ? (
                  <span className="scored">{e.amount >= 0 ? 'Awarded' : 'Deducted'} {signed(e.amount)}</span>
                ) : (
                  <>
                    <button className="btn good" aria-label={`Correct: award ${clue.value} to ${t.name}`} onClick={() => score(t.id, 1)}>Correct +{clue.value}</button>
                    <button className="btn bad" aria-label={`Incorrect: deduct ${clue.value} from ${t.name}`} onClick={() => score(t.id, -1)}>Incorrect −{clue.value}</button>
                  </>
                )}
              </div>
            )
          })}
        </div>
        <button className="btn" onClick={() => { apply((s) => (s.played[clue.id] ? s : { ...s, played: { ...s.played, [clue.id]: true } })); onClose() }}>No score · mark played</button>
      </div>
    </div>
  )
}

function Drawer({ session, apply, onClose, initialTeam }: { initialTeam?: string; session: Session; apply: (f: (s: Session) => Session) => void; onClose: () => void }) {
  const [teamId, setTeamId] = useState(initialTeam ?? '')
  const [kind, setKind] = useState<'bonus' | 'adjust'>('bonus')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [msg, setMsg] = useState('')
  const lastSubmit = useRef(0)
  const target = session.teams.find((t) => t.id === teamId)?.id ?? session.teams[0]?.id ?? ''

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const now = Date.now()
    if (now - lastSubmit.current < 700) return // double-click guard
    const n = Number(amount)
    if (!target || !amount.trim() || !Number.isFinite(n) || n === 0) return void setMsg('Enter a non-zero amount.')
    lastSubmit.current = now
    const amt = kind === 'bonus' ? Math.abs(n) : n
    apply((s) => ({ ...s, history: [...s.history, { id: uid(), teamId: target, amount: amt, kind, at: now, reason: note.trim() || (kind === 'bonus' ? 'Bonus' : 'Manual adjustment') }] }))
    setAmount('')
    setNote('')
    setMsg('')
  }

  return (
    <aside className="drawer" aria-label="Scoring and history">
      <div className="row"><h2 className="grow">Scoring &amp; history</h2><button className="btn small" onClick={onClose}>Close</button></div>

      <h3>Teams</h3>
      {session.teams.map((t) => {
        const used = session.history.some((e) => e.teamId === t.id)
        return (
          <div key={t.id} className="row">
            <input className="grow" aria-label="Team name" value={t.name} onChange={(e) => apply((s) => ({ ...s, teams: s.teams.map((x) => (x.id === t.id ? { ...x, name: e.target.value } : x)) }))} />
            <button className="icon danger" disabled={used} title={used ? 'Teams with score history cannot be removed' : 'Remove team'} aria-label={`Remove ${t.name}`} onClick={() => apply((s) => ({ ...s, teams: s.teams.filter((x) => x.id !== t.id) }))}>✕</button>
          </div>
        )
      })}
      <button className="btn small" onClick={() => apply((s) => ({ ...s, teams: [...s.teams, { id: uid(), name: `Team ${s.teams.length + 1}` }] }))}>+ Add team</button>

      <h3>Bonus or adjustment</h3>
      <form onSubmit={submit} className="adjust">
        <label><span className="field-label">Team</span>
          <select value={target} onChange={(e) => setTeamId(e.target.value)}>{session.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        </label>
        <label><span className="field-label">Type</span>
          <select value={kind} onChange={(e) => setKind(e.target.value as 'bonus' | 'adjust')}>
            <option value="bonus">Bonus (adds points)</option>
            <option value="adjust">Adjustment (+ or −)</option>
          </select>
        </label>
        <label><span className="field-label">Amount</span><input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={kind === 'bonus' ? '100' : '-100 or 100'} /></label>
        <label><span className="field-label">Note (optional)</span><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why?" /></label>
        <button className="btn primary" type="submit" disabled={!session.teams.length}>{kind === 'bonus' ? 'Award bonus' : 'Apply adjustment'}</button>
        {msg && <p className="error" role="alert">{msg}</p>}
      </form>

      <h3>History</h3>
      {session.history.length === 0 ? <p className="muted">No scoring yet.</p> : (
        <table className="history">
          <thead><tr><th>Team</th><th>Amount</th><th>Reason</th></tr></thead>
          <tbody>
            {[...session.history].reverse().map((e) => (
              <tr key={e.id}><td>{teamName(session.teams, e.teamId)}</td><td className={e.amount < 0 ? 'neg' : 'pos'}>{signed(e.amount)}</td><td>{e.reason}</td></tr>
            ))}
          </tbody>
        </table>
      )}
      <button className="btn" disabled={!session.history.length} onClick={() => apply(undoLast)}><Icon name="undo" /> Undo last action</button>
    </aside>
  )
}

const blankFinal: FinalState = { wagers: {}, wagersLocked: false, promptRevealed: false, answerRevealed: false }

function FinalPanel({ final, session, apply }: { final: FinalRound; session: Session; apply: (f: (s: Session) => Session) => void }) {
  const fs = session.finals[final.id] ?? blankFinal
  const setFs = (p: Partial<FinalState>) => apply((s) => ({ ...s, finals: { ...s.finals, [final.id]: { ...(s.finals[final.id] ?? blankFinal), ...p } } }))
  const [drafts, setDrafts] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(fs.wagers).map(([k, v]) => [k, String(v)])))
  const parsed = (id: string) => (/^\d+$/.test((drafts[id] ?? '').trim()) ? Number(drafts[id]) : NaN)
  const allValid = session.teams.every((t) => Number.isFinite(parsed(t.id)))
  const wagerFor = (id: string) => (final.wagering ? fs.wagers[id] ?? 0 : final.value)
  const lock = () => setFs({ wagers: Object.fromEntries(session.teams.map((t) => [t.id, parsed(t.id)])), wagersLocked: true, promptRevealed: true })
  const stage = fs.promptRevealed ? (fs.answerRevealed ? 3 : 2) : 1

  const score = (teamId: string, outcome: 'correct' | 'wrong' | 'none') => {
    const amt = wagerFor(teamId)
    apply((s) => addEntry(s, { teamId, finalId: final.id, kind: 'final', amount: outcome === 'correct' ? amt : outcome === 'wrong' ? -amt : 0, reason: `Final (${final.category}) — ${outcome === 'correct' ? 'correct' : outcome === 'wrong' ? 'incorrect' : 'no score'}${final.wagering && outcome !== 'none' ? `, wager ${amt}` : ''}` }))
  }

  return (
    <div className="final-panel">
      <div className="final-cat">Final round · {final.category}</div>
      {stage === 1 && (
        <div className="stage-card">
          {final.wagering ? (
            <>
              <h2>Record each team's wager</h2>
              <p className="muted">The prompt stays hidden until wagers are locked in.</p>
              <div className="wager-grid">
                {session.teams.map((t) => {
                  const bad = drafts[t.id] !== undefined && drafts[t.id] !== '' && !Number.isFinite(parsed(t.id))
                  const over = Number.isFinite(parsed(t.id)) && parsed(t.id) > Math.max(0, scoreOf(session, t.id))
                  return (
                    <label key={t.id}>
                      <span className="field-label">{t.name} (score {fmt(scoreOf(session, t.id))})</span>
                      <input inputMode="numeric" value={drafts[t.id] ?? ''} onChange={(e) => setDrafts({ ...drafts, [t.id]: e.target.value })} placeholder="Wager" aria-invalid={bad} />
                      {bad && <span className="error">Whole number, 0 or more.</span>}
                      {over && <span className="warn">Above current score.</span>}
                    </label>
                  )
                })}
              </div>
              <button className="btn primary big" disabled={!allValid || !session.teams.length} onClick={lock}>Lock wagers &amp; reveal prompt</button>
            </>
          ) : (
            <>
              <h2>{final.category}</h2>
              <button className="btn primary big" onClick={() => setFs({ promptRevealed: true })}>Reveal prompt</button>
            </>
          )}
        </div>
      )}
      {stage >= 2 && (
        <div className="stage-card"><RichView content={final.prompt} /></div>
      )}
      {stage === 2 && <button className="btn primary big" onClick={() => setFs({ answerRevealed: true })}>Reveal answer</button>}
      {stage === 3 && (
        <>
          <div className="stage-card answer"><div className="field-label">Answer</div><RichView content={final.answer} /></div>
          <div className="award-grid final-score">
            {session.teams.map((t) => {
              const e = finalEntry(session, final.id, t.id)
              const amt = wagerFor(t.id)
              return (
                <div key={t.id} className="award-team">
                  <span className="team-name">{t.name}{final.wagering ? ` (wagered ${fmt(amt)})` : ''}</span>
                  {e ? <span className="scored">{e.amount === 0 ? 'No score' : (e.amount > 0 ? 'Correct ' : 'Incorrect ') + signed(e.amount)}</span> : (
                    <>
                      <button className="btn good" onClick={() => score(t.id, 'correct')}>Correct {signed(amt)}</button>
                      <button className="btn bad" onClick={() => score(t.id, 'wrong')}>Incorrect {signed(-amt)}</button>
                      <button className="btn" onClick={() => score(t.id, 'none')}>No score</button>
                    </>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

function TeamSetup({ session, apply }: { session: Session; apply: (f: (s: Session) => Session) => void }) {
  const [focusId, setFocusId] = useState<string | null>(null)
  const inputs = useRef<Record<string, HTMLInputElement | null>>({})
  useEffect(() => {
    if (focusId) {
      inputs.current[focusId]?.focus()
      inputs.current[focusId]?.select()
      setFocusId(null)
    }
  }, [focusId, session.teams])
  const add = () => {
    const id = uid()
    apply((s) => ({ ...s, teams: [...s.teams, { id, name: `Team ${s.teams.length + 1}` }] }))
    setFocusId(id)
  }
  const done = () => apply((s) => ({ ...s, setupDone: true, teams: s.teams.map((t, i) => (t.name.trim() ? t : { ...t, name: `Team ${i + 1}` })) }))
  return (
    <div className="overlay setup-overlay">
      <div className="setup" role="dialog" aria-modal="true" aria-label="Team setup">
        <h2>Set up teams</h2>
        <p className="muted">Add as many teams as you need and name them. You can rename teams any time, even mid-game; scores and history stay with the team.</p>
        <div className="setup-list">
          {session.teams.map((t, i) => {
            const used = session.history.some((e) => e.teamId === t.id)
            return (
              <div key={t.id} className="row">
                <span className="num">{i + 1}</span>
                <input
                  ref={(el) => { inputs.current[t.id] = el }}
                  className="grow"
                  aria-label={`Team ${i + 1} name`}
                  value={t.name}
                  onChange={(e) => apply((s) => ({ ...s, teams: s.teams.map((x) => (x.id === t.id ? { ...x, name: e.target.value } : x)) }))}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (i === session.teams.length - 1) add() } }}
                />
                <button className="icon danger" disabled={used} aria-label={`Remove ${t.name}`} title={used ? 'Teams with score history cannot be removed' : 'Remove team'} onClick={() => apply((s) => ({ ...s, teams: s.teams.filter((x) => x.id !== t.id) }))}>✕</button>
              </div>
            )
          })}
        </div>
        <div className="row">
          <button className="btn add-team" onClick={add}><Icon name="plus" /> Add team</button>
          <span className="spacer" />
          <button className="btn primary big" disabled={!session.teams.length} onClick={done}>Start game →</button>
        </div>
      </div>
    </div>
  )
}
