import { useEffect, useRef } from 'react'
import { Network, Play, X } from 'lucide-react'
import { useStore, activeSheet } from '../store/store'
import { getCurrentLayout } from '../layout/current'
import { isCheckItem, isDone, progressOf } from '../model/checklist'
import { taskLine } from '../model/task'
import type { Sheet } from '../model/types'

/** Plain text that edits in place; the change lands when you leave it (Enter leaves, Shift+Enter is a new line). */
function EditText({ id, text, className, placeholder }: { id: string; text: string; className?: string; placeholder?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (ref.current && document.activeElement !== ref.current && ref.current.innerText !== text) ref.current.innerText = text
  }, [text])
  return (
    <div
      ref={ref}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      spellCheck={useStore.getState().prefs.spellcheck}
      data-placeholder={placeholder}
      className={`min-w-[2ch] whitespace-pre-wrap break-words rounded-sm outline-none focus:bg-accent/10 ${className ?? ''}`}
      onFocus={() => useStore.getState().select([id])}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault()
          ;(e.target as HTMLElement).blur()
        } else if (e.key === 'Escape') {
          ;(e.target as HTMLElement).innerText = text
          ;(e.target as HTMLElement).blur()
          e.stopPropagation()
        }
      }}
      onBlur={(e) => {
        const t = e.currentTarget.innerText.replace(/\n+$/, '')
        if (t !== text) useStore.getState().setText(id, t || text)
      }}
    />
  )
}

/** The map read top to bottom like a document: the central topic as the title, main topics as headings. */
function DocView({ sheet }: { sheet: Sheet }) {
  const st = useStore.getState
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || (e.target as HTMLElement)?.isContentEditable) return
      e.stopPropagation()
      st().setUI({ outlineOpen: false })
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [st])
  const layout = getCurrentLayout()
  const extras = (id: string) => {
    const n = sheet.nodes[id]
    const p = progressOf(sheet.nodes, id)
    const t = taskLine(n.task)
    if (!n.labels?.length && !t && n.task?.progress === undefined && !p) return null
    return (
      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px] text-ui-muted">
        {p && <span className="rounded-full bg-ui-segment px-2 py-0.5">{p.done}/{p.total} done</span>}
        {n.labels?.map((l) => (
          <span key={l} className="rounded-full bg-ui-segment px-2 py-0.5">{l}</span>
        ))}
        {(t || n.task?.progress !== undefined) && <span>{[t, n.task?.progress !== undefined ? `${n.task.progress}%` : ''].filter(Boolean).join(' · ')}</span>}
      </div>
    )
  }
  const tick = (id: string) =>
    isCheckItem(sheet.nodes, id) ? (
      <button
        className={`mr-2 mt-[0.3em] flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border-[1.6px] ${isDone(sheet.nodes, id) ? 'border-accent bg-accent text-white' : 'border-ui-subtle'}`}
        onClick={() => st().toggleDone([id])}
        title="Tick off"
      >
        {isDone(sheet.nodes, id) && <svg width="10" height="10" viewBox="0 0 10 10"><path d="M1.8 5.2 4 7.3 8.3 2.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
      </button>
    ) : null
  const done = (id: string) => isCheckItem(sheet.nodes, id) && isDone(sheet.nodes, id)

  const branch = (id: string, depth: number): React.ReactNode => {
    const n = sheet.nodes[id]
    if (!n) return null
    const kids = n.children
    if (depth === 1) {
      const color = layout?.boxes[id]?.branchColor ?? 'currentColor'
      return (
        <section key={id} className="mt-9">
          <div className="flex items-start gap-3">
            <span className="mt-[0.45em] h-[0.9em] w-1 shrink-0 rounded-full" style={{ background: color }} />
            {tick(id)}
            <div className="min-w-0 flex-1">
              <EditText id={id} text={n.text} className={`text-[22px] font-semibold leading-snug text-ui-text ${done(id) ? 'line-through opacity-50' : ''}`} />
              {extras(id)}
            </div>
          </div>
          {kids.length > 0 && <div className="mt-3 pl-4">{kids.map((k) => branch(k, 2))}</div>}
        </section>
      )
    }
    return (
      <div key={id} className={depth === 2 ? 'mt-3' : 'mt-1.5'}>
        <div className="flex items-start">
          {depth > 2 && !isCheckItem(sheet.nodes, id) && <span className="mr-2.5 mt-[0.62em] h-[5px] w-[5px] shrink-0 rounded-full bg-ui-subtle" />}
          {tick(id)}
          <div className="min-w-0 flex-1">
            <EditText id={id} text={n.text} className={`${depth === 2 ? 'text-[16px] font-medium text-ui-text' : 'text-[15px] text-ui-muted'} leading-relaxed ${done(id) ? 'line-through opacity-50' : ''}`} />
            {extras(id)}
          </div>
        </div>
        {kids.length > 0 && <div className="pl-5">{kids.map((k) => branch(k, depth + 1))}</div>}
      </div>
    )
  }

  const roots = [sheet.rootId, ...(sheet.floating ?? []).map((f) => f.id).filter((id) => sheet.nodes[id])]
  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-ui-bg" data-testid="outline-doc">
      <div className="flex items-center justify-end gap-1 px-4 pt-3" data-tauri-drag-region>
        <button title="Back to the mind map (Esc)" className="flex h-8 w-8 items-center justify-center rounded-md text-ui-muted hover:bg-ui-hover hover:text-ui-text" onClick={() => st().setUI({ outlineOpen: false })}>
          <X size={16} />
        </button>
      </div>
      <div className="scroll-thin flex-1 overflow-y-auto">
        <article className="mx-auto w-full max-w-[720px] px-10 pb-24 pt-6">
          {roots.map((r, i) => (
            <div key={r} className={i ? 'mt-20 border-t border-ui-border pt-12' : ''}>
              <EditText id={r} text={sheet.nodes[r].text} className="text-[34px] font-bold leading-tight tracking-tight text-ui-text" />
              {extras(r)}
              <div className="mt-2 text-[13px] text-ui-subtle">{sheet.title}</div>
              {sheet.nodes[r].children.map((k) => branch(k, 1))}
            </div>
          ))}
        </article>
      </div>
      {/* same corner as the map's status bar, with the outline button swapped for the mind map */}
      <div className="absolute bottom-3 right-3 flex items-center gap-0.5 rounded-xl border border-ui-border bg-ui-panel/95 px-2 py-1 text-[12px] text-ui-muted shadow-sm backdrop-blur" data-testid="doc-status-bar">
        <span className="px-2 tabular-nums">Topics: {Object.keys(sheet.nodes).length}</span>
        <span className="mx-1 h-4 w-px bg-ui-border" />
        <button
          title="Back to the mind map"
          data-testid="doc-to-map"
          className="flex h-7 items-center gap-1.5 rounded-md px-2 hover:bg-ui-hover hover:text-ui-text"
          onClick={() => st().setUI({ outlineOpen: false })}
        >
          <Network size={14} /> Mind map
        </button>
        <button title="Pitch – present this map" className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-ui-hover hover:text-ui-text" onClick={() => st().setUI({ outlineOpen: false, pitchOpen: true })}>
          <Play size={14} />
        </button>
      </div>
    </div>
  )
}

/** Outline: the whole map as a full-page document. The Mind map button (or Esc) goes back. */
export function Outliner() {
  const open = useStore((s) => s.outlineOpen)
  const sheet = useStore((s) => activeSheet(s.file))
  if (!open) return null
  return <DocView sheet={sheet} />
}
