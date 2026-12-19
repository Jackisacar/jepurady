import { produce } from 'immer'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Editor } from './components/Editor'
import { Host } from './components/Host'
import { Library } from './components/Library'
import { cloneGame, newGame } from './lib/model'
import { exportGame, parseImport } from './lib/portable'
import { sampleGame } from './lib/sample'
import { listGames, removeGame, saveGame } from './lib/storage'
import type { Game } from './types'

type Route = { page: 'library' } | { page: 'edit' | 'play'; id: string }
const parse = (): Route => {
  const m = location.hash.match(/^#\/(edit|play)\/([\w-]+)/)
  return m ? { page: m[1] as 'edit' | 'play', id: m[2] } : { page: 'library' }
}

export function App() {
  const [games, setGames] = useState<Game[] | null>(null)
  const [route, setRoute] = useState<Route>(parse)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(0)
  const timers = useRef<Record<string, number>>({})
  const latest = useRef<Record<string, Game>>({})
  const [storageError, setStorageError] = useState('')

  useEffect(() => {
    listGames().then(setGames, (e) => { setGames([]); setStorageError(`Browser storage is unavailable (${e?.message ?? e}). Games will not be saved.`) })
    const h = () => setRoute(parse())
    window.addEventListener('hashchange', h)
    return () => window.removeEventListener('hashchange', h)
  }, [])

  const go = (hash: string) => { location.hash = hash; setError('') }

  const flush = useCallback(() => {
    for (const [id, t] of Object.entries(timers.current)) {
      clearTimeout(t)
      const g = latest.current[id]
      delete timers.current[id]
      if (g) void saveGame(g).then(() => setPending((n) => Math.max(0, n - 1)))
    }
  }, [])
  useEffect(() => {
    const h = () => flush()
    window.addEventListener('pagehide', h)
    document.addEventListener('visibilitychange', h)
    return () => { window.removeEventListener('pagehide', h); document.removeEventListener('visibilitychange', h) }
  }, [flush])

  const persist = (g: Game) => {
    latest.current[g.id] = g
    if (!timers.current[g.id]) setPending((n) => n + 1)
    clearTimeout(timers.current[g.id])
    timers.current[g.id] = window.setTimeout(() => {
      delete timers.current[g.id]
      void saveGame(latest.current[g.id]).then(() => setPending((n) => Math.max(0, n - 1)))
    }, 300)
  }

  const addGame = (g: Game, hash?: string) => {
    setGames((gs) => [...(gs ?? []), g])
    void saveGame(g)
    if (hash) go(hash)
  }

  const update = (id: string, fn: (g: Game) => void) =>
    setGames((gs) => (gs ?? []).map((g) => {
      if (g.id !== id) return g
      const next = produce(g, (d) => { fn(d as Game); d.updatedAt = Date.now() })
      persist(next)
      return next
    }))

  const doExport = (g: Game) => {
    const blob = new Blob([exportGame(g)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${(g.title || 'game').replace(/[^\w-]+/g, '_')}.jepurady.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }

  const doImport = async (file: File) => {
    setError('')
    try {
      const g = parseImport(await file.text())
      addGame(g)
    } catch (e) {
      setError(`Import failed: ${e instanceof Error ? e.message : 'unknown error'} Your saved games were not changed.`)
    }
  }

  if (!games) return <p className="muted pad">Loading…</p>
  const game = route.page === 'library' ? undefined : games.find((g) => g.id === route.id)

  if (route.page === 'edit' && game)
    return <Editor game={game} saving={pending > 0} update={(fn) => update(game.id, fn)} onExit={() => { flush(); go('#/') }} onHost={() => { flush(); go(`#/play/${game.id}`) }} onExport={() => doExport(game)} />
  if (route.page === 'play' && game) return <Host game={game} onExit={() => go('#/')} />

  return (
    <>
      {storageError && <p className="error banner" role="alert">{storageError}</p>}
      {route.page !== 'library' && <p className="error banner" role="alert">That game was not found.</p>}
      <Library
        games={games}
        error={error}
        onNew={() => { const g = newGame(); addGame(g, `#/edit/${g.id}`) }}
        onSample={() => addGame(sampleGame())}
        onOpen={(id) => go(`#/edit/${id}`)}
        onHost={(id) => go(`#/play/${id}`)}
        onDuplicate={(id) => { const g = games.find((x) => x.id === id); if (g) addGame(cloneGame(g, `${g.title} (copy)`)) }}
        onExport={(id) => { const g = games.find((x) => x.id === id); if (g) doExport(g) }}
        onDelete={(id) => { setGames(games.filter((g) => g.id !== id)); void removeGame(id) }}
        onImport={doImport}
      />
    </>
  )
}
