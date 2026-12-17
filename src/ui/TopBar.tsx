import { useState } from 'react'
import { PanelRight, Plus, RedoDot, Smile, SquareDashed, Tag, X } from 'lucide-react'
import { useStore, activeSheet } from '../store/store'
import { exportMap, newMap, openMap, saveMap } from '../services/fileActions'
import { MenuButton, mod, usePopover } from './controls'
import type { TaskInfo } from '../model/types'
import { HomeButton } from './Home'
import { addDays, daysBetween, hasTask } from '../model/task'

function IconBtn({ title, onClick, children, disabled, active, testId }: { title: string; onClick: () => void; children: React.ReactNode; disabled?: boolean; active?: boolean; testId?: string }) {
  return (
    <button
      title={title}
      aria-label={title}
      data-testid={testId}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
        disabled ? 'text-ui-subtle opacity-50' : active ? 'bg-ui-active text-ui-text shadow-sm' : 'text-ui-muted hover:bg-ui-hover hover:text-ui-text'
      }`}
    >
      {children}
    </button>
  )
}

/** Add a topic and start typing in it straight away. */
const addAndEdit = (add: () => string | null) => {
  const id = add()
  if (id) useStore.getState().startEdit(id, 'node', true)
}

const SummaryIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 3 Q4.5 3 4.5 5.5 V7 Q4.5 9 6.5 9 Q4.5 9 4.5 11 V12.5 Q4.5 15 2 15" />
    <rect x="9" y="6.5" width="7" height="5" rx="1.2" />
  </svg>
)

const TaskIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="2.5" width="12" height="11" rx="1.8" />
    <path d="M4.8 6 H11.2 M4.8 8.8 H8" />
    <circle cx="13.5" cy="13.5" r="3.4" fill="var(--noda-panel, transparent)" />
    <path d="M11.9 13.5 L13.1 14.7 L15.1 12.5" />
  </svg>
)

/** Labels: little tags under the topic. Type and press Enter to add one. */
function LabelsButton({ disabled }: { disabled: boolean }) {
  const { open, setOpen, ref } = usePopover()
  const file = useStore((s) => s.file)
  const sel = useStore((s) => s.selectedIds)
  const [draft, setDraft] = useState('')
  const nodes = activeSheet(file).nodes
  const first = sel.map((id) => nodes[id]).find(Boolean)
  const current = first?.labels ?? []
  const used = [...new Set(Object.values(nodes).flatMap((n) => n.labels ?? []))].filter((l) => !current.includes(l))
  const set = (labels: string[]) => useStore.getState().setLabels(sel, labels)
  const add = (l: string) => {
    const t = l.trim()
    if (t) set([...current, t])
    setDraft('')
  }
  return (
    <div className="relative" ref={ref}>
      <IconBtn title="Labels" onClick={() => setOpen(!open)} disabled={disabled} active={open} testId="tb-labels">
        <Tag size={17} />
      </IconBtn>
      {open && first && (
        <div className="pop-in absolute left-1/2 top-10 z-50 w-[260px] -translate-x-1/2 rounded-xl border border-ui-border bg-ui-elevated p-3 shadow-ui" data-testid="labels-popover">
          <div className="mb-2 text-[12px] font-semibold text-ui-muted">Labels</div>
          <div className="flex flex-wrap gap-1.5">
            {current.map((l) => (
              <span key={l} className="flex items-center gap-1 rounded-full bg-ui-segment py-0.5 pl-2.5 pr-1 text-[12px] text-ui-text">
                {l}
                <button className="rounded-full p-0.5 text-ui-muted hover:bg-ui-hover hover:text-ui-text" title="Remove" onClick={() => set(current.filter((x) => x !== l))}>
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
          <input
            autoFocus
            value={draft}
            placeholder={current.length ? 'Add another label' : 'Type a label and press Enter'}
            className="mt-2 h-8 w-full rounded-md border border-ui-border bg-ui-field px-2 text-[13px] text-ui-text outline-none focus:border-accent"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (e.key === 'Enter' || e.key === ',') {
                e.preventDefault()
                add(draft)
              } else if (e.key === 'Backspace' && !draft && current.length) set(current.slice(0, -1))
              else if (e.key === 'Escape') setOpen(false)
            }}
          />
          {used.length > 0 && (
            <div className="mt-2.5">
              <div className="mb-1 text-2xs text-ui-subtle">Used in this map</div>
              <div className="flex flex-wrap gap-1.5">
                {used.slice(0, 12).map((l) => (
                  <button key={l} onClick={() => add(l)} className="rounded-full border border-ui-border px-2.5 py-0.5 text-[12px] text-ui-muted hover:border-accent hover:text-ui-text">
                    + {l}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/** Task info: start and end dates, how many days, and how far along it is. */
function TaskButton({ disabled }: { disabled: boolean }) {
  const { open, setOpen, ref } = usePopover()
  const file = useStore((s) => s.file)
  const sel = useStore((s) => s.selectedIds)
  const first = sel.map((id) => activeSheet(file).nodes[id]).find(Boolean)
  const t: TaskInfo = first?.task ?? {}
  const save = (patch: Partial<TaskInfo>, key?: string) => {
    const next: TaskInfo = { ...t, ...patch }
    // keep dates and duration in step: dates win, a duration fills in the end date
    if (('start' in patch || 'end' in patch) && next.start && next.end) next.days = daysBetween(next.start, next.end)
    else if ('days' in patch && next.start && next.days) next.end = addDays(next.start, next.days)
    useStore.getState().setTask(sel, next)
    void key
  }
  const field = 'h-8 w-full rounded-md border border-ui-border bg-ui-field px-2 text-[13px] text-ui-text outline-none focus:border-accent'
  return (
    <div className="relative" ref={ref}>
      <IconBtn title="Task info – dates, duration and progress" onClick={() => setOpen(!open)} disabled={disabled} active={open} testId="tb-task">
        <TaskIcon />
      </IconBtn>
      {open && first && (
        <div
          className="pop-in absolute left-1/2 top-10 z-50 w-[280px] -translate-x-1/2 rounded-xl border border-ui-border bg-ui-elevated p-3 shadow-ui"
          data-testid="task-popover"
          onKeyDown={(e) => e.stopPropagation()}
        >
          <div className="mb-2 text-[12px] font-semibold text-ui-muted">Task info</div>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-2xs text-ui-subtle">
              Start
              <input type="date" className={`${field} mt-0.5`} value={t.start ?? ''} onChange={(e) => save({ start: e.target.value || undefined })} data-testid="task-start" />
            </label>
            <label className="text-2xs text-ui-subtle">
              End
              <input type="date" className={`${field} mt-0.5`} value={t.end ?? ''} onChange={(e) => save({ end: e.target.value || undefined })} data-testid="task-end" />
            </label>
          </div>
          <label className="mt-2 block text-2xs text-ui-subtle">
            Duration (days)
            <input
              type="number"
              min={1}
              className={`${field} mt-0.5`}
              value={t.days ?? ''}
              onChange={(e) => save({ days: e.target.value ? Math.max(1, Math.round(Number(e.target.value))) : undefined })}
              data-testid="task-days"
            />
          </label>
          <div className="mt-2.5">
            <div className="flex items-center justify-between text-2xs text-ui-subtle">
              <span>Progress</span>
              <span className="tabular-nums text-ui-text">{t.progress ?? 0}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={t.progress ?? 0}
              className="mt-1 w-full accent-[#2F80ED]"
              onChange={(e) => save({ progress: Number(e.target.value) }, 'progress')}
              data-testid="task-progress"
            />
            <div className="mt-1 flex gap-1">
              {[0, 25, 50, 75, 100].map((v) => (
                <button key={v} onClick={() => save({ progress: v })} className={`h-6 flex-1 rounded-md text-[11px] ${t.progress === v ? 'bg-accent text-white' : 'bg-ui-segment text-ui-muted hover:text-ui-text'}`}>
                  {v}%
                </button>
              ))}
            </div>
          </div>
          {hasTask(first.task) && (
            <button className="mt-3 h-7 w-full rounded-md border border-ui-border text-[12px] text-ui-muted hover:bg-ui-hover" onClick={() => useStore.getState().setTask(sel, undefined)}>
              Clear task info
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/** In the macOS desktop app the window buttons float over the top-left corner, so the title starts to their right. */
export const macDesktop =
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window && /Mac/.test(navigator.platform)

export function TopBar() {
  const title = useStore((s) => s.file.title)
  const dirty = useStore((s) => s.dirty)
  const filePath = useStore((s) => s.filePath)
  const panel = useStore((s) => s.panel)
  const inspectorOpen = useStore((s) => s.inspectorOpen)
  const hasSel = useStore((s) => s.selectedIds.length > 0)
  const st = useStore.getState
  const [editingTitle, setEditingTitle] = useState(false)

  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex h-toolbar items-center justify-between gap-3 px-3 pt-2" data-testid="toolbar">
      <div
        data-tauri-drag-region
        className={`pointer-events-auto flex min-h-[40px] min-w-0 items-center gap-2.5 rounded-xl border border-ui-border bg-ui-panel/95 py-1 pr-3 shadow-sm backdrop-blur pl-3 ${macDesktop ? 'ml-[80px]' : ''}`}
      >
        <HomeButton />
        <div className="min-w-0 leading-tight" data-tauri-drag-region>
          {editingTitle ? (
            <input
              autoFocus
              defaultValue={title}
              className="w-48 rounded border border-accent bg-ui-panel px-1 text-[13px] font-semibold text-ui-text outline-none"
              onBlur={(e) => {
                st().setTitle(e.target.value.trim() || 'Untitled Map')
                setEditingTitle(false)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                if (e.key === 'Escape') setEditingTitle(false)
              }}
            />
          ) : (
            <button className="block max-w-[220px] truncate text-left text-[13px] font-semibold text-ui-text" title="Rename" onDoubleClick={() => setEditingTitle(true)} onClick={() => setEditingTitle(true)}>
              {title}
            </button>
          )}
          <div className="text-2xs text-ui-subtle">{dirty ? 'Edited' : filePath ? 'Saved' : 'Saved on this device'}</div>
        </div>
        <div data-testid="file-menu">
          <MenuButton
            title="File"
            items={[
              { label: 'New map…', hint: `${mod}N`, onClick: () => newMap() },
              { label: 'Open…', hint: `${mod}O`, onClick: () => openMap() },
              { label: 'Save', hint: `${mod}S`, onClick: () => saveMap() },
              { label: 'Save as…', hint: `⇧${mod}S`, onClick: () => saveMap(true) },
              { label: 'Export PNG image', hint: '.png', onClick: () => exportMap('png') },
              { label: 'Export SVG vector', hint: '.svg', onClick: () => exportMap('svg') },
              { label: 'Export Markdown', hint: '.md', onClick: () => exportMap('md') },
            ]}
          />
        </div>
      </div>

      <div className="pointer-events-auto flex items-center gap-0.5 rounded-full border border-ui-border bg-ui-panel/95 px-2 py-0.5 shadow-sm backdrop-blur" data-testid="main-toolbar">
        <IconBtn title="Relationship" onClick={() => st().startRelationship()} disabled={!hasSel} testId="tb-relationship">
          <RedoDot size={17} />
        </IconBtn>
        <IconBtn title="Summary" onClick={() => st().addSummary()} disabled={!hasSel} testId="tb-summary">
          <SummaryIcon />
        </IconBtn>
        <IconBtn title="Boundary – group the selected topics" onClick={() => st().toggleBoundary()} disabled={!hasSel} testId="tb-boundary">
          <SquareDashed size={17} />
        </IconBtn>
        <LabelsButton disabled={!hasSel} />
        <TaskButton disabled={!hasSel} />
        <span className="mx-1 h-5 w-px bg-ui-border" />
        <MenuButton
          title="Add a topic"
          icon={<Plus size={18} />}
          items={[
            { label: 'Subtopic', hint: 'Tab', onClick: () => addAndEdit(() => st().addChild()) },
            { label: 'Topic after', hint: '↩', onClick: () => addAndEdit(() => st().addSibling()) },
            { label: 'Topic before', hint: '⇧↩', onClick: () => addAndEdit(() => st().addSibling(undefined, true)) },
            { label: 'Floating central topic', hint: `⇧${mod}↩`, onClick: () => st().addCentralTopic() },
          ]}
        />
      </div>

      <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-ui-border bg-ui-panel/95 p-0.5 shadow-sm">
        <IconBtn
          title="Markers & stickers"
          active={inspectorOpen && panel === 'markers'}
          onClick={() => st().setUI(inspectorOpen && panel === 'markers' ? { panel: 'format' } : { panel: 'markers', inspectorOpen: true })}
        >
          <Smile size={16} />
        </IconBtn>
        <IconBtn
          title="Format panel"
          active={inspectorOpen && panel === 'format'}
          onClick={() => st().setUI(inspectorOpen && panel === 'format' ? { inspectorOpen: false } : { panel: 'format', inspectorOpen: true })}
          testId="toggle-inspector"
        >
          <PanelRight size={16} />
        </IconBtn>
      </div>
    </header>
  )
}
