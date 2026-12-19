/** Splits authored text into paragraphs, inline math, display math. Pure, so it is unit tested. */
export type Token =
  | { kind: 'text'; text: string }
  | { kind: 'inline'; src: string; raw: string }
  | { kind: 'display'; src: string; raw: string }
  | { kind: 'break' } // paragraph break (blank line)

const MATH = /\\\$|\$\$([\s\S]+?)\$\$|\$((?:\\[\s\S]|[^$\\\n])+?)\$/g

export function tokenize(text: string): Token[] {
  const out: Token[] = []
  const pushText = (chunk: string) => {
    if (!chunk) return
    const parts = chunk.split(/\n[ \t]*\n+/)
    parts.forEach((p, i) => {
      if (i > 0) out.push({ kind: 'break' })
      if (p) out.push({ kind: 'text', text: p.replace(/\\\$/g, '$') })
    })
  }
  let last = 0
  for (const m of text.matchAll(MATH)) {
    const idx = m.index ?? 0
    if (m[0] === '\\$') continue // escaped dollar stays literal text
    pushText(text.slice(last, idx))
    if (m[1] !== undefined) out.push({ kind: 'display', src: m[1].trim(), raw: m[0] })
    else out.push({ kind: 'inline', src: m[2], raw: m[0] })
    last = idx + m[0].length
  }
  pushText(text.slice(last))
  return out
}

/** Is the caret (character offset) inside a $...$ or $$...$$ span? Unclosed `$` counts as inside. */
export function caretInMath(text: string, pos: number): boolean {
  for (const m of text.matchAll(MATH)) {
    const idx = m.index ?? 0
    if (m[0] === '\\$') continue
    if (pos > idx && pos < idx + m[0].length) return true
  }
  const before = text.slice(0, pos).replace(/\\\$/g, '')
  return ((before.match(/\$/g) ?? []).length % 2) === 1
}
