import { describe, expect, it } from 'vitest'
import { tokenize, caretInMath } from './mathParse'
import { addEntry, emptySession, scoreOf, undoLast } from './scoring'
import { exportGame, parseImport } from './portable'
import { sampleGame } from './sample'

describe('tokenize', () => {
  it('splits inline, display and paragraphs', () => {
    const t = tokenize('A $x^2$ b\n\nC $$y$$')
    expect(t.map((x) => x.kind)).toEqual(['text', 'inline', 'text', 'break', 'text', 'display'])
  })
  it('keeps escaped dollars as text and still finds later math', () => {
    const t = tokenize('costs \\$5 and $x$')
    expect(t.filter((x) => x.kind === 'inline')).toHaveLength(1)
    expect(t[0]).toEqual({ kind: 'text', text: 'costs $5 and ' })
  })
  it('detects caret inside math', () => {
    expect(caretInMath('a $x+y$ b', 5)).toBe(true)
    expect(caretInMath('a $x+y$ b', 8)).toBe(false)
  })
})

describe('scoring', () => {
  const s0 = emptySession('g')
  const [a, b] = s0.teams
  it('derives scores from history and undoes', () => {
    let s = addEntry(s0, { teamId: a.id, amount: 200, kind: 'award', clueId: 'c1', reason: 'x' })
    s = addEntry(s, { teamId: b.id, amount: -200, kind: 'deduct', clueId: 'c1', reason: 'x' })
    expect([scoreOf(s, a.id), scoreOf(s, b.id)]).toEqual([200, -200])
    s = undoLast(s)
    expect(scoreOf(s, b.id)).toBe(0)
  })
  it('refuses to score the same clue twice for a team', () => {
    const s = addEntry(s0, { teamId: a.id, amount: 100, kind: 'award', clueId: 'c1', reason: 'x' })
    expect(addEntry(s, { teamId: a.id, amount: 100, kind: 'award', clueId: 'c1', reason: 'x' })).toBe(s)
  })
})

describe('import/export', () => {
  it('round-trips the sample game including images and LaTeX', () => {
    const g = sampleGame()
    const back = parseImport(exportGame(g))
    expect(back.id).not.toBe(g.id)
    expect(JSON.stringify(back.rounds[0].categories[0].clues[2].question.map(({ id: _i, ...r }) => r))).toBe(
      JSON.stringify(g.rounds[0].categories[0].clues[2].question.map(({ id: _i, ...r }) => r)),
    )
  })
  it('rejects bad files with readable errors', () => {
    expect(() => parseImport('{nope')).toThrow(/not valid JSON/)
    expect(() => parseImport('{"format":"other"}')).toThrow(/not a Jepurady/)
    expect(() => parseImport(JSON.stringify({ format: 'jepurady-game', version: 1, game: { title: 't', rounds: [{ name: 'r', categories: [{ name: 'c', clues: [{ value: 'x' }] }] }] } }))).toThrow(/value/)
  })
})
