import type { Game, Session } from '../types'

const DB = 'jepurady'
let dbp: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1)
      req.onupgradeneeded = () => {
        const db = req.result
        db.createObjectStore('games', { keyPath: 'id' })
        db.createObjectStore('sessions', { keyPath: 'gameId' })
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  }
  return dbp
}

function run<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(store, mode)
        const req = fn(tx.objectStore(store))
        tx.oncomplete = () => resolve(req.result)
        tx.onerror = () => reject(tx.error)
        tx.onabort = () => reject(tx.error)
      }),
  )
}

export const listGames = () => run<Game[]>('games', 'readonly', (s) => s.getAll())
export const saveGame = (g: Game) => run('games', 'readwrite', (s) => s.put(g))
export const removeGame = (id: string) =>
  run('games', 'readwrite', (s) => s.delete(id)).then(() => run('sessions', 'readwrite', (s) => s.delete(id)))
export const loadSession = (gameId: string) => run<Session | undefined>('sessions', 'readonly', (s) => s.get(gameId))
export const saveSession = (s: Session) => run('sessions', 'readwrite', (st) => st.put(s))
export const removeSession = (id: string) => run('sessions', 'readwrite', (s) => s.delete(id))
