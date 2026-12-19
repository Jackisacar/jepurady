import type { ScoreEntry, Session, Team } from '../types'
import { uid } from './ids'

export const emptySession = (gameId: string): Session => ({
  gameId,
  teams: [
    { id: uid(), name: 'Team 1' },
    { id: uid(), name: 'Team 2' },
  ],
  played: {},
  history: [],
  finals: {},
  setupDone: false,
})

/** Scores are always derived from the history, so the board and the log cannot disagree. */
export const scoreOf = (s: Session, teamId: string): number =>
  s.history.reduce((n, e) => (e.teamId === teamId ? n + e.amount : n), 0)

export const clueEntry = (s: Session, clueId: string, teamId: string): ScoreEntry | undefined =>
  s.history.find((e) => e.clueId === clueId && e.teamId === teamId)

export const finalEntry = (s: Session, finalId: string, teamId: string): ScoreEntry | undefined =>
  s.history.find((e) => e.finalId === finalId && e.teamId === teamId)

/** Returns the session unchanged (same reference) when the entry would double-score. */
export function addEntry(s: Session, e: Omit<ScoreEntry, 'id' | 'at'>): Session {
  if (!Number.isFinite(e.amount)) return s
  if (e.clueId && clueEntry(s, e.clueId, e.teamId)) return s
  if (e.finalId && finalEntry(s, e.finalId, e.teamId)) return s
  const entry: ScoreEntry = { ...e, id: uid(), at: Date.now() }
  return { ...s, history: [...s.history, entry], played: e.clueId ? { ...s.played, [e.clueId]: true } : s.played }
}

export const undoLast = (s: Session): Session => (s.history.length ? { ...s, history: s.history.slice(0, -1) } : s)

export const teamName = (teams: Team[], id: string) => teams.find((t) => t.id === id)?.name ?? 'Removed team'
