import { useEffect, useRef, useState } from 'react'
import type { Clue, Content } from '../types'
import { RichView } from './MathText'
import { RichEditor } from './RichEditor'

interface Props {
  catName: string
  clue: Clue
  isNew: boolean
  position: { index: number; count: number }
  onSave: (c: Clue, next: boolean) => void
  onClose: () => void
  onDelete?: () => void
  onMove?: (d: -1 | 1) => void
}

export function ClueEditor({ catName, clue, isNew, position, onSave, onClose, onDelete, onMove }: Props) {
  const [q, setQ] = useState<Content>(clue.question)
  const [a, setA] = useState<Content>(clue.answer)
  const [value, setValue] = useState(String(clue.value))
  const [touched, setTouched] = useState(false)
  const [asking, setAsking] = useState(false)
  const [err, setErr] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const dirty = touched

  const num = Number(value)
  const validValue = value.trim() !== '' && Number.isFinite(num)
  const draft = (): Clue => ({ ...clue, value: num, question: q, answer: a })

  const save = (next: boolean) => {
    if (!validValue) return setErr('Enter a point value (a number).')
    onSave(draft(), next)
  }
  const tryClose = () => (dirty ? setAsking(true) : onClose())

  useEffect(() => {
    if (!dirty) return
    const h = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') tryClose()
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') save(e.shiftKey)
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  })

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && tryClose()}>
      <div className="clue-modal" ref={box} role="dialog" aria-modal="true" aria-label={`${isNew ? 'New' : 'Edit'} clue in ${catName}`}>
        <div className="cm-head">
          <div className="grow">
            <div className="field-label">{catName}</div>
            <h2>{isNew ? 'New question' : `Question ${position.index + 1} of ${position.count}`}</h2>
          </div>
          <label className="cm-value">
            <span className="field-label">Points</span>
            <input
              className="value-input"
              type="number"
              value={value}
              aria-invalid={!validValue}
              onChange={(e) => {
                setValue(e.target.value)
                setTouched(true)
                setErr('')
              }}
            />
          </label>
          <button className="icon" aria-label="Close editor" onClick={tryClose}>
            ✕
          </button>
        </div>

        <div className="cm-body">
          <div className="cm-fields">
            <RichEditor
              label="Question"
              content={q}
              autoFocus
              showPreview={false}
              onChange={(c) => {
                setQ(c)
                setTouched(true)
              }}
            />
            <RichEditor
              label="Answer (hidden until the host reveals it)"
              content={a}
              showPreview={false}
              onChange={(c) => {
                setA(c)
                setTouched(true)
              }}
            />
          </div>
          <aside className="cm-preview play-preview" aria-label="Preview as shown during play">
            <div className="field-label">Preview — as shown during play</div>
            <div className="pv-head">
              <span>{catName}</span>
              <strong>{validValue ? num : '—'}</strong>
            </div>
            <div className="stage-card">
              <RichView content={q} />
            </div>
            <div className="stage-card answer">
              <div className="field-label">Answer · shown only when revealed</div>
              <RichView content={a} />
            </div>
          </aside>
        </div>

        {asking ? (
          <div className="cm-foot ask" role="alertdialog" aria-label="Unsaved changes">
            <strong className="grow">You have unsaved changes.</strong>
            <button className="btn" onClick={onClose}>
              Discard
            </button>
            <button className="btn" onClick={() => setAsking(false)}>
              Keep editing
            </button>
            <button className="btn primary" onClick={() => save(false)}>
              Save
            </button>
          </div>
        ) : (
          <div className="cm-foot">
            {!isNew && onMove && (
              <span className="btn-group">
                <button className="btn small" disabled={position.index === 0} onClick={() => onMove(-1)}>
                  ← Move earlier
                </button>
                <button className="btn small" disabled={position.index === position.count - 1} onClick={() => onMove(1)}>
                  Move later →
                </button>
              </span>
            )}
            {!isNew && onDelete && (
              <button className="btn small danger-btn" onClick={onDelete}>
                Delete
              </button>
            )}
            {err && (
              <span className="error" role="alert">
                {err}
              </span>
            )}
            <span className="spacer" />
            <span className="kbd" aria-hidden="true">Ctrl+Enter save · Ctrl+Shift+Enter save &amp; next</span>
            <button className="btn" onClick={tryClose}>
              Cancel
            </button>
            <button className="btn primary" onClick={() => save(false)}>
              Save
            </button>
            <button className="btn primary" title="Ctrl+Shift+Enter" onClick={() => save(true)}>
              Save &amp; Next →
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
