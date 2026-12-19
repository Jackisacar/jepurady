import type { Category, Clue, Content, FinalRound, Game, Round } from '../types'
import { uid } from './ids'

export const text = (t = ''): Content => [{ id: uid(), type: 'text', text: t }]
export const newClue = (value = 100): Clue => ({ id: uid(), value, question: text(), answer: text() })
export const newCategory = (name = 'New category', values = [100, 200, 300]): Category => ({
  id: uid(),
  name,
  clues: values.map(newClue),
})
export const newRound = (name = 'New round'): Round => ({ id: uid(), name, categories: [newCategory('Category 1')] })
export const newFinal = (): FinalRound => ({
  id: uid(),
  category: 'Final category',
  prompt: text(),
  answer: text(),
  wagering: true,
  value: 1000,
})
export const newGame = (title = 'Untitled game'): Game => ({
  id: uid(),
  title,
  rounds: [newRound('Round 1')],
  finals: [],
  updatedAt: Date.now(),
})

/** Deep copy with every id regenerated, used for duplicate and import. */
export function cloneGame(g: Game, title: string): Game {
  const c = <T,>(x: T): T => JSON.parse(JSON.stringify(x))
  const content = (ct: Content): Content => c(ct).map((b) => ({ ...b, id: uid() }))
  return {
    id: uid(),
    title,
    updatedAt: Date.now(),
    rounds: g.rounds.map((r) => ({
      id: uid(),
      name: r.name,
      categories: r.categories.map((cat) => ({
        id: uid(),
        name: cat.name,
        clues: cat.clues.map((cl) => ({ id: uid(), value: cl.value, question: content(cl.question), answer: content(cl.answer) })),
      })),
    })),
    finals: g.finals.map((f) => ({ ...f, id: uid(), prompt: content(f.prompt), answer: content(f.answer) })),
  }
}

export function move<T>(arr: T[], i: number, d: -1 | 1): void {
  const j = i + d
  if (j < 0 || j >= arr.length) return
  ;[arr[i], arr[j]] = [arr[j], arr[i]]
}
