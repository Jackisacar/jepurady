import { useEffect, useLayoutEffect, useRef, useState, type ClipboardEvent, type DragEvent } from 'react'
import { uid } from '../lib/ids'
import { fileToDataUrl } from '../lib/images'
import { caretInMath } from '../lib/mathParse'
import { move } from '../lib/model'
import type { Block, Content } from '../types'
import { Icon } from './Icon'
import { findMathErrors, RichView } from './MathText'

/** `|` marks where the caret lands. Wrapping `$` is added automatically outside math. */
const SNIPPETS: Record<string, { label: string; title: string; body: string; display?: boolean }> = {
  frac: { label: 'a⁄b  Fraction', title: 'Fraction', body: '\\frac{|}{}' },
  exp: { label: 'xⁿ  Exponent', title: 'Exponent', body: '^{|}' },
  sqrt: { label: '√  Square root', title: 'Square root', body: '\\sqrt{|}' },
  matrix: { label: '[ ]  Matrix', title: 'Matrix (2×2)', body: '\\begin{bmatrix} | & b \\\\ c & d \\end{bmatrix}', display: true },
}

interface Props {
  label: string
  content: Content
  onChange: (c: Content) => void
  autoFocus?: boolean
  showPreview?: boolean
}

export function RichEditor({ label, content, onChange, autoFocus, showPreview = true }: Props) {
  const refs = useRef<Record<string, HTMLTextAreaElement | null>>({})
  const pendingSel = useRef<{ id: string; pos: number } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const active = useRef<string | null>(null)
  const imgTarget = useRef<{ id: string | null; caret: number }>({ id: null, caret: -1 })
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const [eqOpen, setEqOpen] = useState(false)

  useEffect(() => {
    if (autoFocus) {
      const el = refs.current[content.find((b) => b.type === 'text')?.id ?? '']
      el?.focus()
      el?.setSelectionRange(el.value.length, el.value.length)
    }
    // only on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useLayoutEffect(() => {
    const p = pendingSel.current
    if (!p) return
    pendingSel.current = null
    const el = refs.current[p.id]
    if (el) {
      el.focus()
      el.setSelectionRange(p.pos, p.pos)
    }
  })

  /** The text block the toolbar acts on: last one focused, else the last text block. */
  const targetId = (): string | null => {
    if (active.current && content.some((b) => b.id === active.current && b.type === 'text')) return active.current
    const texts = content.filter((b) => b.type === 'text')
    return texts.length ? texts[texts.length - 1].id : null
  }

  const setText = (id: string, text: string) => onChange(content.map((b) => (b.id === id && b.type === 'text' ? { ...b, text } : b)))
  const patch = (id: string, p: Partial<Block>) => onChange(content.map((b) => (b.id === id ? ({ ...b, ...p } as Block) : b)))
  const reorder = (i: number, d: -1 | 1) => {
    const next = [...content]
    move(next, i, d)
    onChange(next)
  }
  const remove = (id: string) => {
    const next = content.filter((b) => b.id !== id)
    onChange(next.length ? next : [{ id: uid(), type: 'text', text: '' }])
  }

  const insertSnippet = (key: string) => {
    const id = targetId()
    if (!id) return
    const el = refs.current[id]
    const block = content.find((b) => b.id === id)
    if (!el || !block || block.type !== 'text') return
    const s = SNIPPETS[key]
    const [a, b] = [el.selectionStart, el.selectionEnd]
    const sel = block.text.slice(a, b)
    let body = s.body
    if (sel) body = key === 'frac' ? `\\frac{${sel}}{|}` : key === 'exp' ? `^{${sel}|}` : key === 'sqrt' ? `\\sqrt{${sel}|}` : body
    let pre = '',
      post = ''
    if (!caretInMath(block.text, a)) [pre, post] = s.display ? ['$$\n', '\n$$'] : ['$', '$']
    const caretAt = body.indexOf('|')
    pendingSel.current = { id, pos: a + pre.length + caretAt }
    setText(id, block.text.slice(0, a) + pre + body.replace('|', '') + post + block.text.slice(b))
  }

  const wrapMath = (display: boolean) => {
    const id = targetId()
    if (!id) return
    const el = refs.current[id]
    const block = content.find((b) => b.id === id)
    if (!el || !block || block.type !== 'text') return
    const [a, b] = [el.selectionStart, el.selectionEnd]
    const d = display ? '$$' : '$'
    pendingSel.current = { id, pos: a + d.length + (b - a) }
    setText(id, block.text.slice(0, a) + d + block.text.slice(a, b) + d + block.text.slice(b))
  }

  /** Adds images, splitting the text block at the caret so images sit between paragraphs. */
  const addImages = async (files: File[], afterId: string | null, caret = -1) => {
    setError('')
    const imgs: Block[] = []
    for (const f of files) {
      try {
        imgs.push({ id: uid(), type: 'image', src: await fileToDataUrl(f), alt: '' })
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not add that image.')
      }
    }
    if (!imgs.length) return
    const idx = afterId ? content.findIndex((b) => b.id === afterId) : content.length - 1
    const target = content[idx]
    const next = [...content]
    if (target && target.type === 'text' && caret >= 0 && caret < target.text.length && target.text.slice(caret).trim()) {
      const tail: Block = { id: uid(), type: 'text', text: target.text.slice(caret).replace(/^\n+/, '') }
      next.splice(idx, 1, { ...target, text: target.text.slice(0, caret).replace(/\n+$/, '') }, ...imgs, tail)
    } else next.splice(idx + 1, 0, ...imgs)
    if (next[next.length - 1].type === 'image') next.push({ id: uid(), type: 'text', text: '' })
    onChange(next)
  }

  const pickImage = () => {
    fileInput.current?.click()
  }
  const imageFiles = (list: DataTransfer | null) => Array.from(list?.files ?? []).filter((f) => f.type.startsWith('image/'))
  const onPaste = (e: ClipboardEvent) => {
    const files = imageFiles(e.clipboardData)
    if (!files.length) return
    e.preventDefault()
    const t = e.target as HTMLElement
    const id = t instanceof HTMLTextAreaElement ? t.dataset.block ?? null : null
    void addImages(files, id, id ? (t as HTMLTextAreaElement).selectionStart : -1)
  }
  const onDrop = (e: DragEvent) => {
    setDragging(false)
    const files = imageFiles(e.dataTransfer)
    if (!files.length) return
    e.preventDefault()
    void addImages(files, targetId())
  }

  const errors = content.flatMap((b) => (b.type === 'text' ? findMathErrors(b.text) : []))

  return (
    <div
      className={'rich-editor' + (dragging ? ' dragging' : '')}
      onPaste={onPaste}
      onDragOver={(e) => {
        if (Array.from(e.dataTransfer.types).includes('Files')) {
          e.preventDefault()
          setDragging(true)
        }
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <div className="re-head">
        <div className="field-label">{label}</div>
        <div className="re-actions">
          <button type="button" className="btn small" aria-expanded={eqOpen} onClick={() => setEqOpen((o) => !o)}>
            <Icon name="sigma" /> Insert equation
          </button>
          <button
            type="button"
            className="btn small"
            onClick={() => {
              const id = targetId()
              const caret = id ? refs.current[id]?.selectionStart ?? -1 : -1
              imgTarget.current = { id, caret }
              pickImage()
            }}
          >
            <Icon name="image" /> Add image
          </button>
        </div>
      </div>
      {eqOpen && (
        <div className="eq-menu" role="toolbar" aria-label="Insert equation">
          {Object.entries(SNIPPETS).map(([k, s]) => (
            <button key={k} type="button" className="chip" title={s.title} onClick={() => insertSnippet(k)}>
              {s.label}
            </button>
          ))}
          <button type="button" className="chip" onClick={() => wrapMath(false)}>
            $…$ Inline
          </button>
          <button type="button" className="chip" onClick={() => wrapMath(true)}>
            $$…$$ Display
          </button>
          <span className="muted small-text">Or just type LaTeX, e.g. $x^2$.</span>
        </div>
      )}
      {content.map((b, i) => (
        <div key={b.id} className={'block block-' + b.type}>
          {b.type === 'text' ? (
            <div className="text-block">
              <textarea
                ref={(el) => {
                  refs.current[b.id] = el
                }}
                data-block={b.id}
                aria-label={label}
                value={b.text}
                rows={Math.max(i === 0 ? 4 : 2, b.text.split('\n').length + 1)}
                spellCheck
                onFocus={() => (active.current = b.id)}
                placeholder="Type text. Use $x^2$ for math, $$…$$ for a display equation. Paste or drop images here."
                onChange={(e) => setText(b.id, e.target.value)}
              />
              {content.length > 1 && <BlockButtons i={i} n={content.length} onMove={reorder} onRemove={() => remove(b.id)} what="text" />}
            </div>
          ) : (
            <div className="image-row">
              <img src={b.src} alt={b.alt} />
              <div className="image-meta">
                <label>
                  <span>Alt text</span>
                  <input value={b.alt} placeholder="Describe the image for screen readers" onChange={(e) => patch(b.id, { alt: e.target.value })} />
                </label>
                <BlockButtons i={i} n={content.length} onMove={reorder} onRemove={() => remove(b.id)} what="image" />
              </div>
            </div>
          )}
        </div>
      ))}
      <div className="add-row">
        <button type="button" className="btn small" onClick={() => onChange([...content, { id: uid(), type: 'text', text: '' }])}>
          + Text paragraph
        </button>
        <span className="muted small-text">Drag an image in or paste a screenshot at the caret.</span>
      </div>
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        multiple
        hidden
        aria-label={`${label}: choose image`}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          e.target.value = ''
          void addImages(files, imgTarget.current.id, imgTarget.current.caret)
        }}
      />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {errors.length > 0 && (
        <ul className="error-list" role="alert">
          {errors.map((e, i) => (
            <li key={i}>
              <code>{e.raw.length > 60 ? e.raw.slice(0, 57) + '…' : e.raw}</code> — {e.message}
            </li>
          ))}
        </ul>
      )}
      {showPreview && (
        <div className="preview">
          <div className="field-label">Preview</div>
          <RichView content={content} />
        </div>
      )}
    </div>
  )
}


function BlockButtons({ i, n, onMove, onRemove, what }: { i: number; n: number; onMove: (i: number, d: -1 | 1) => void; onRemove: () => void; what: string }) {
  return (
    <span className="btn-group block-tools">
      <button type="button" className="icon" aria-label={`Move ${what} up`} title="Move up" disabled={i === 0} onClick={() => onMove(i, -1)}>
        ↑
      </button>
      <button type="button" className="icon" aria-label={`Move ${what} down`} title="Move down" disabled={i === n - 1} onClick={() => onMove(i, 1)}>
        ↓
      </button>
      <button type="button" className="icon danger" aria-label={`Remove ${what}`} title="Remove" onClick={onRemove}>
        ✕
      </button>
    </span>
  )
}
