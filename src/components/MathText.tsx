import katex from 'katex'
import 'katex/dist/katex.min.css'
import { Fragment, type ReactNode } from 'react'
import { tokenize } from '../lib/mathParse'
import { Icon } from './Icon'
import type { Content } from '../types'

type Rendered = { html: string } | { error: string }
const cache = new Map<string, Rendered>()

export function renderMath(src: string, display: boolean): Rendered {
  const key = (display ? 'D:' : 'I:') + src
  let r = cache.get(key)
  if (!r) {
    try {
      r = { html: katex.renderToString(src, { displayMode: display, throwOnError: true, strict: 'ignore', trust: false, output: 'htmlAndMathml' }) }
    } catch (e) {
      r = { error: (e instanceof Error ? e.message : String(e)).replace(/^KaTeX parse error:\s*/, '') }
    }
    if (cache.size > 2000) cache.clear()
    cache.set(key, r)
  }
  return r
}

export function findMathErrors(text: string): { raw: string; message: string }[] {
  const out: { raw: string; message: string }[] = []
  for (const t of tokenize(text)) {
    if (t.kind === 'inline' || t.kind === 'display') {
      const r = renderMath(t.src, t.kind === 'display')
      if ('error' in r) out.push({ raw: t.raw, message: r.error })
    }
  }
  return out
}

function lines(s: string, key: string): ReactNode {
  return s.split('\n').map((l, i) => (
    <Fragment key={`${key}${i}`}>
      {i > 0 && <br />}
      {l}
    </Fragment>
  ))
}

export function MathText({ text }: { text: string }) {
  const out: ReactNode[] = []
  let inline: ReactNode[] = []
  const flush = () => {
    if (inline.length) out.push(<p key={`p${out.length}`}>{inline}</p>)
    inline = []
  }
  tokenize(text).forEach((t, i) => {
    if (t.kind === 'break') return flush()
    if (t.kind === 'text') return void inline.push(<Fragment key={i}>{lines(t.text, `t${i}`)}</Fragment>)
    const display = t.kind === 'display'
    const r = renderMath(t.src, display)
    if ('error' in r) {
      const node = (
        <span key={i} className="math-error" role="alert" title={r.error}>
          <code>{t.raw}</code>
          <span className="math-error-msg"> <Icon name="warn" size={12} /> {r.error}</span>
        </span>
      )
      if (display) {
        flush()
        out.push(<div key={`d${i}`}>{node}</div>)
      } else inline.push(node)
      return
    }
    if (display) {
      flush()
      out.push(<div key={`d${i}`} className="math-display" dangerouslySetInnerHTML={{ __html: r.html }} />)
    } else inline.push(<span key={i} dangerouslySetInnerHTML={{ __html: r.html }} />)
  })
  flush()
  return <>{out}</>
}

/** Shared by the editor preview and the host view so both render identically. */
export function RichView({ content }: { content: Content }) {
  const hasAny = content.some((b) => b.type === 'image' || b.text.trim())
  if (!hasAny) return <p className="muted">(empty)</p>
  return (
    <div className="rich">
      {content.map((b) =>
        b.type === 'text' ? (
          b.text.trim() ? <MathText key={b.id} text={b.text} /> : null
        ) : (
          <figure key={b.id} className="rich-fig">
            <img src={b.src} alt={b.alt} />
          </figure>
        ),
      )}
    </div>
  )
}
