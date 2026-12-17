import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { create } from 'zustand'
import {
  ChevronsDownUp, ChevronsUpDown, ClipboardPaste, Copy, CornerDownRight, Eraser, Focus, GitBranchPlus, ListPlus, Maximize, PenLine, Play,
  ListChecks, LocateFixed, Plus, SquareDashed, Scissors, SquareCheck, Spline, SquareDashedBottom, Trash2,
} from 'lucide-react'
import { useStore, activeSheet } from '../store/store'
import { mod } from '../ui/controls'
import { pasteSoon } from '../ui/useKeyboard'
import { isCheckItem, isDone } from '../model/checklist'

type Ctx = { x: number; y: number } & ({ kind: 'pane'; at: { x: number; y: number } } | { kind: 'node'; id: string })
export const useCtx = create<{ ctx: Ctx | null }>(() => ({ ctx: null }))
export const openContextMenu = (ctx: Ctx) => useCtx.setState({ ctx })
const close = () => useCtx.setState({ ctx: null })

type Entry = { label: string; icon: ReactNode; keys?: string; run: () => void; danger?: boolean; disabled?: boolean } | 'sep'

/** Is this topic inside one of the map's boundaries? */
function inBoundary(sheet: ReturnType<typeof activeSheet>, id: string) {
  return (sheet.boundaries ?? []).some((b) => {
    if (b.parentId === null) return b.fromId === id
    const kids = sheet.nodes[b.parentId]?.children ?? []
    const [i0, i1] = [kids.indexOf(b.fromId), kids.indexOf(b.toId)].sort((a, c) => a - c)
    const i = kids.indexOf(id)
    return i >= 0 && i >= i0 && i <= i1
  })
}

function entriesFor(ctx: Ctx): Entry[] {
  const st = useStore.getState()
  if (ctx.kind === 'pane') {
    const anyCollapsed = Object.values(activeSheet(st.file).nodes).some((n) => n.collapsed)
    return [
      { label: 'New central topic here', icon: <Plus size={14} />, keys: `⇧${mod}↩`, run: () => st.addCentralTopic(ctx.at) },
      { label: 'Paste', icon: <ClipboardPaste size={14} />, keys: `${mod}V`, run: () => pasteSoon() },
      'sep',
      { label: 'Fit map to screen', icon: <Focus size={14} />, keys: `${mod}0`, run: () => st.requestFit() },
      anyCollapsed
        ? { label: 'Expand all', icon: <ChevronsUpDown size={14} />, run: () => st.setCollapsedAll(false) }
        : { label: 'Collapse all', icon: <ChevronsDownUp size={14} />, run: () => st.setCollapsedAll(true) },
      'sep',
      { label: 'Start Pitch', icon: <Play size={14} />, run: () => st.setUI({ pitchOpen: true }) },
      { label: st.zen ? 'Leave Zen mode' : 'Zen mode', icon: <Maximize size={14} />, keys: `⇧${mod}F`, run: () => st.toggleZen() },
    ]
  }
  const sheet = activeSheet(st.file)
  const n = sheet.nodes[ctx.id]
  if (!n) return []
  const many = st.selectedIds.length > 1
  const isMainRoot = ctx.id === sheet.rootId
  const isRoot = !n.parentId
  return [
    { label: 'Add subtopic', icon: <GitBranchPlus size={14} />, keys: 'Tab', run: () => { const id = st.addChild(ctx.id); if (id) useStore.getState().startEdit(id, 'node', true) } },
    ...(!isRoot
      ? ([
          { label: 'Add topic after', icon: <CornerDownRight size={14} />, keys: '↩', run: () => { const id = st.addSibling(ctx.id); if (id) useStore.getState().startEdit(id, 'node', true) } },
          { label: 'Add topic before', icon: <ListPlus size={14} />, keys: '⇧↩', run: () => { const id = st.addSibling(ctx.id, true); if (id) useStore.getState().startEdit(id, 'node', true) } },
        ] as Entry[])
      : []),
    { label: 'Edit text', icon: <PenLine size={14} />, keys: 'F2', disabled: many, run: () => st.startEdit(ctx.id, 'node') },
    'sep',
    { label: 'Copy', icon: <Copy size={14} />, keys: `${mod}C`, run: () => st.copySelection() },
    { label: 'Cut', icon: <Scissors size={14} />, keys: `${mod}X`, disabled: isMainRoot, run: () => st.cutSelection() },
    { label: 'Paste into', icon: <ClipboardPaste size={14} />, keys: `${mod}V`, run: () => pasteSoon() },
    'sep',
    { label: 'Relationship', icon: <Spline size={14} />, disabled: many, run: () => st.startRelationship() },
    { label: 'Summary', icon: <SquareDashedBottom size={14} />, disabled: isRoot, run: () => st.addSummary() },
    ...(n.children.length
      ? ([{ label: n.collapsed ? 'Expand branch' : 'Collapse branch', icon: n.collapsed ? <ChevronsUpDown size={14} /> : <ChevronsDownUp size={14} />, keys: `${mod}/`, run: () => st.toggleCollapse(ctx.id) }] as Entry[])
      : []),
    ...(isCheckItem(sheet.nodes, ctx.id)
      ? ([{ label: isDone(sheet.nodes, ctx.id) ? 'Mark as not done' : 'Mark as done', icon: <SquareCheck size={14} />, keys: `${mod}↩`, run: () => st.toggleDone(st.selectedIds.length ? st.selectedIds : [ctx.id]) }] as Entry[])
      : []),
    { label: n.checklist ? 'Remove checklist' : 'Make checklist', icon: <ListChecks size={14} />, keys: `${mod}L`, run: () => st.setChecklist(st.selectedIds.length ? st.selectedIds : [ctx.id], !n.checklist) },
    ...(sheet.settings.freeLayout && (n.offset || st.selectedIds.some((id) => sheet.nodes[id]?.offset))
      ? ([{ label: 'Reset position', icon: <LocateFixed size={14} />, run: () => st.resetPositions(st.selectedIds.length ? st.selectedIds : [ctx.id]) }] as Entry[])
      : []),
    ...(inBoundary(sheet, ctx.id)
      ? ([{ label: 'Remove boundary', icon: <SquareDashed size={14} />, run: () => st.removeBoundariesOf(ctx.id) }] as Entry[])
      : ([{ label: 'Boundary', icon: <SquareDashed size={14} />, run: () => { if (!st.selectedIds.includes(ctx.id)) st.select([ctx.id]); useStore.getState().toggleBoundary() } }] as Entry[])),
    { label: 'Reset style', icon: <Eraser size={14} />, run: () => st.resetStyle(st.selectedIds.length ? st.selectedIds : [ctx.id]) },
    'sep',
    { label: many ? 'Delete topics' : 'Delete', icon: <Trash2 size={14} />, keys: '⌫', danger: true, disabled: isMainRoot && !many, run: () => st.deleteSelected() },
  ]
}

/** Right-click menu for the canvas and for topics. */
export function ContextMenu() {
  const ctx = useCtx((s) => s.ctx)
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)

  useLayoutEffect(() => {
    if (!ctx || !ref.current) return setPos(null)
    // keep the whole menu on screen
    const r = ref.current.getBoundingClientRect()
    setPos({ x: Math.min(ctx.x, innerWidth - r.width - 8), y: Math.min(ctx.y, innerHeight - r.height - 8) })
  }, [ctx])

  useEffect(() => {
    if (!ctx) return
    const onDown = (e: Event) => { if (!ref.current?.contains(e.target as Node)) close() }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close() } }
    addEventListener('pointerdown', onDown, true)
    addEventListener('keydown', onKey, true)
    addEventListener('wheel', close, { passive: true })
    addEventListener('blur', close)
    return () => {
      removeEventListener('pointerdown', onDown, true)
      removeEventListener('keydown', onKey, true)
      removeEventListener('wheel', close)
      removeEventListener('blur', close)
    }
  }, [ctx])

  if (!ctx) return null
  const entries = entriesFor(ctx)
  return (
    <div
      ref={ref}
      role="menu"
      data-testid="context-menu"
      onContextMenu={(e) => e.preventDefault()}
      className="settings-in fixed z-[80] min-w-[220px] rounded-xl border border-ui-border bg-ui-panel/95 p-1 shadow-xl backdrop-blur"
      style={{ left: (pos ?? ctx).x, top: (pos ?? ctx).y, visibility: pos ? 'visible' : 'hidden' }}
    >
      {entries.map((e, i) =>
        e === 'sep' ? (
          <div key={`s${i}`} className="my-1 h-px bg-ui-border" />
        ) : (
          <button
            key={e.label}
            role="menuitem"
            disabled={e.disabled}
            onClick={() => {
              close()
              useStore.getState().commitEdit()
              e.run()
            }}
            className={`flex h-7 w-full items-center gap-2 rounded-md px-2 text-left text-[13px] disabled:opacity-40 ${e.danger ? 'text-[#E5484D] hover:bg-[#E5484D]/10' : 'text-ui-text hover:bg-ui-hover'} disabled:hover:bg-transparent`}
          >
            <span className="text-ui-muted">{e.icon}</span>
            <span className="flex-1">{e.label}</span>
            {e.keys && <span className="text-[11.5px] text-ui-muted">{e.keys}</span>}
          </button>
        ),
      )}
    </div>
  )
}
