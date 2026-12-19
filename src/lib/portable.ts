import type { Block, Content, FinalRound, Game, Round } from '../types'
import { cloneGame } from './model'

export const FORMAT = 'jepurady-game'
export const VERSION = 1

export function exportGame(g: Game): string {
  return JSON.stringify({ format: FORMAT, version: VERSION, exportedAt: new Date().toISOString(), game: g }, null, 2)
}

class Bad extends Error {}
const fail = (m: string): never => {
  throw new Bad(m)
}
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, where: string): string => (typeof v === 'string' ? v : fail(`${where} must be text.`))
const arr = (v: unknown, where: string): unknown[] => (Array.isArray(v) ? v : fail(`${where} must be a list.`))
const num = (v: unknown, where: string): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : fail(`${where} must be a number.`)

function content(v: unknown, where: string): Content {
  return arr(v, where).map((b, i): Block => {
    const w = `${where}[${i + 1}]`
    if (!isObj(b)) return fail(`${w} is not a content block.`)
    if (b.type === 'text') return { id: 'x', type: 'text', text: str(b.text, `${w}.text`) }
    if (b.type === 'image') {
      const src = str(b.src, `${w}.src`)
      if (!/^data:image\/(png|jpe?g|gif|webp|svg\+xml|avif|bmp);/i.test(src)) fail(`${w} has an image that is not an embedded image.`)
      return { id: 'x', type: 'image', src, alt: typeof b.alt === 'string' ? b.alt : '' }
    }
    return fail(`${w} has unknown block type.`)
  })
}

/** Validates a whole file; returns a game with fresh ids or throws an Error with a readable message. */
export function parseImport(raw: string): Game {
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    throw new Error('This file is not valid JSON.')
  }
  try {
    if (!isObj(data) || data.format !== FORMAT) fail('This is not a Jepurady game export.')
    const d = data as Record<string, unknown>
    if (typeof d.version !== 'number' || d.version > VERSION) fail('This export was made by a newer version of Jepurady.')
    if (!isObj(d.game)) fail('The export has no game in it.')
    const g = d.game as Record<string, unknown>
    const rounds: Round[] = arr(g.rounds, 'rounds').map((r, i) => {
      if (!isObj(r)) return fail(`Round ${i + 1} is malformed.`)
      return {
        id: 'x',
        name: str(r.name, `Round ${i + 1} name`),
        categories: arr(r.categories, `Round ${i + 1} categories`).map((c, j) => {
          if (!isObj(c)) return fail(`Round ${i + 1} category ${j + 1} is malformed.`)
          return {
            id: 'x',
            name: str(c.name, `Round ${i + 1} category ${j + 1} name`),
            clues: arr(c.clues, `Round ${i + 1} category ${j + 1} clues`).map((k, n) => {
              const w = `Round ${i + 1} category ${j + 1} clue ${n + 1}`
              if (!isObj(k)) return fail(`${w} is malformed.`)
              return { id: 'x', value: num(k.value, `${w} value`), question: content(k.question, `${w} question`), answer: content(k.answer, `${w} answer`) }
            }),
          }
        }),
      }
    })
    const finals: FinalRound[] = arr(g.finals ?? [], 'finals').map((f, i) => {
      if (!isObj(f)) return fail(`Final round ${i + 1} is malformed.`)
      return {
        id: 'x',
        category: str(f.category, `Final ${i + 1} category`),
        prompt: content(f.prompt, `Final ${i + 1} prompt`),
        answer: content(f.answer, `Final ${i + 1} answer`),
        wagering: f.wagering === true,
        value: typeof f.value === 'number' && Number.isFinite(f.value) ? f.value : 1000,
      }
    })
    const title = str(g.title, 'Game title')
    return cloneGame({ id: 'x', title, rounds, finals, updatedAt: 0 }, title)
  } catch (e) {
    if (e instanceof Bad) throw new Error(e.message)
    throw e
  }
}
