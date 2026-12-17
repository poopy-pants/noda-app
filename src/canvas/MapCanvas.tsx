import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ReactFlow, Background, BackgroundVariant, ViewportPortal, Position, useReactFlow, useViewport,
  type Edge, type Node, type NodeMouseHandler,
} from '@xyflow/react'
import { useStore, activeSheet } from '../store/store'
import { computeLayout, type Box, type EdgeOut, type LayoutOptions, type LayoutResult } from '../layout/engine'
import { setCurrentLayout } from '../layout/current'
import { descendants, isAncestor } from '../model/defaults'
import { TopicNode, SummaryNode, NodePreview, type TopicData, type SummaryData } from './TopicNode'
import { PathEdge, type PathEdgeData } from './PathEdge'
import { openContextMenu } from './ContextMenu'
import { mix } from '../model/themes'

const nodeTypes = { topic: TopicNode, summary: SummaryNode }
const edgeTypes = { path: PathEdge }

type Drop = { id: string; zone: 'into' | 'before' | 'after' } | null

interface DragItem {
  id: string
  ox: number // offset of this topic's preview from the grabbed topic's preview
  oy: number
  hidden: number // sub-topics travelling inside it
}

interface DragState {
  id: string // the topic under the pointer
  x: number // its preview top-left, flow coordinates
  y: number
  items: DragItem[] // everything being carried, including the grabbed topic
}

const isTypingTarget = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)

/** Curved preview connector from the drop target to where the topic would land. */
function previewPath(t: Box, px: number, py: number, pw: number, ph: number): string {
  const cx = px + pw / 2
  const cy = py + ph / 2
  if (t.badgeSide === 'down' || t.badgeSide === 'up') {
    const sy = t.badgeSide === 'down' ? t.y + t.h / 2 : t.y - t.h / 2
    const ey = t.badgeSide === 'down' ? py : py + ph
    const my = (sy + ey) / 2
    return `M${t.x},${sy} C${t.x},${my} ${cx},${my} ${cx},${ey}`
  }
  const right = cx >= t.x
  const sx = right ? t.x + t.w / 2 : t.x - t.w / 2
  const ex = right ? px : px + pw
  const mx = (sx + ex) / 2
  return `M${sx},${t.y} C${mx},${t.y} ${mx},${cy} ${ex},${cy}`
}

/** Shaping handles for the selected relationship: drag either one, double-click to go back to the automatic curve. */
function RelHandles({ edge, color }: { edge: EdgeOut; color: string }) {
  const { zoom } = useViewport()
  const c = edge.ctrl
  if (!c || !edge.relId) return null
  const s = 1 / zoom // keep handles the same size on screen at any zoom
  const reset = () => useStore.getState().updateRelationship(edge.relId!, { c1: undefined, c2: undefined })
  return (
    <ViewportPortal>
      <svg className="pointer-events-none absolute left-0 top-0 overflow-visible" width={1} height={1} style={{ zIndex: 1001 }}>
        <path
          d={`M${c.p0[0]},${c.p0[1]} L${c.c1[0]},${c.c1[1]} M${c.p3[0]},${c.p3[1]} L${c.c2[0]},${c.c2[1]}`}
          stroke={color}
          strokeWidth={1.2 * s}
          strokeDasharray={`${3 * s} ${3 * s}`}
          fill="none"
        />
      </svg>
      {([['1', c.c1], ['2', c.c2]] as const).map(([which, p]) => (
        <div
          key={which}
          data-relhandle={which}
          data-relid={edge.relId}
          data-testid={`rel-handle-${which}`}
          title="Drag to reshape · double-click to reset the curve"
          className="absolute left-0 top-0 rounded-full bg-white shadow"
          style={{
            width: 12 * s,
            height: 12 * s,
            border: `${2 * s}px solid ${color}`,
            transform: `translate(${p[0] - 6 * s}px, ${p[1] - 6 * s}px)`,
            zIndex: 1002,
            cursor: 'grab',
            pointerEvents: 'all',
          }}
          onDoubleClick={(ev) => {
            ev.stopPropagation()
            reset()
          }}
        />
      ))}
    </ViewportPortal>
  )
}

/**
 * The layout already knows every topic's exact size, so tell React Flow up front (size + connection points).
 * Otherwise React Flow forgets its measurements each time the map changes and hides all branch lines
 * until it re-measures — which can be missed after a drag, leaving the lines gone for good.
 */
function sized(w: number, h: number): Pick<Node, 'width' | 'height' | 'measured' | 'handles'> {
  return {
    width: w,
    height: h,
    measured: { width: w, height: h },
    handles: [
      { id: null, type: 'target', position: Position.Left, x: 0, y: h / 2 - 0.5, width: 1, height: 1 },
      { id: null, type: 'source', position: Position.Right, x: w - 1, y: h / 2 - 0.5, width: 1, height: 1 },
    ],
  }
}

export function MapCanvas() {
  const sheet = useStore((s) => activeSheet(s.file))
  const editing = useStore((s) => s.editing)
  const resizing = useStore((s) => s.resizing)
  const selectedIds = useStore((s) => s.selectedIds)
  const extraSel = useStore((s) => s.extraSel)
  const relMode = useStore((s) => s.relMode)
  const fitRequest = useStore((s) => s.fitRequest)
  const focusRequest = useStore((s) => s.focusRequest)
  const rf = useReactFlow()
  const wrapRef = useRef<HTMLDivElement>(null)
  const [drop, setDrop] = useState<Drop>(null)
  const [drag, setDrag] = useState<DragState | null>(null)
  const [ghost, setGhost] = useState<Set<string> | null>(null)
  const [marquee, setMarquee] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null)
  const [relBend, setRelBend] = useState<LayoutOptions['relBend']>(null)
  const spaceRef = useRef(false)
  const suppressPaneClick = useRef(false)

  const layout: LayoutResult = useMemo(
    () =>
      computeLayout(sheet, {
        draft: editing ? { id: editing.id, text: editing.text, kind: editing.kind } : null,
        resize: resizing,
        relBend,
      }),
    [sheet, editing, resizing, relBend],
  )
  setCurrentLayout(layout)
  const layoutRef = useRef(layout)
  layoutRef.current = layout

  const theme = layout.theme
  const sel = useMemo(() => new Set(selectedIds), [selectedIds])

  const nodes: Node[] = useMemo(() => {
    const out: Node[] = layout.order.map((id) => {
      const b = layout.boxes[id]
      const isEditing = editing?.kind === 'node' && editing.id === id
      const data: TopicData = {
        box: b,
        isRoot: !sheet.nodes[id]?.parentId,
        isMainRoot: id === sheet.rootId,
        selected: sel.has(id),
        single: sel.has(id) && selectedIds.length === 1 && !relMode && !drag,
        editing: isEditing,
        draft: isEditing ? editing!.text : '',
        drop: drop?.id === id ? drop.zone : null,
        ghost: !!ghost?.has(id),
        relMode: !!relMode,
        selectionColor: theme.selection,
        dark: theme.dark,
      }
      return {
        id,
        type: 'topic',
        position: { x: b.x - b.w / 2, y: b.y - b.h / 2 },
        ...sized(b.w, b.h),
        data,
        draggable: false,
        selectable: false,
        zIndex: sel.has(id) ? 10 : 1,
      }
    })
    for (const b of layout.summaries) {
      const isEditing = editing?.kind === 'summary' && editing.id === b.id
      const data: SummaryData = {
        box: b,
        selected: extraSel?.kind === 'summary' && extraSel.id === b.id,
        editing: isEditing,
        draft: isEditing ? editing!.text : '',
        selectionColor: theme.selection,
      }
      out.push({
        id: b.id,
        type: 'summary',
        position: { x: b.x - b.w / 2, y: b.y - b.h / 2 },
        ...sized(b.w, b.h),
        data,
        draggable: false,
        selectable: false,
        zIndex: 1,
      })
    }
    return out
  }, [layout, sel, selectedIds.length, editing, relMode, theme, extraSel, sheet, drop, ghost, drag])


  const edges: Edge[] = useMemo(
    () =>
      layout.edges.map((e) => {
        const isRel = e.kind === 'relationship'
        const selected = isRel && extraSel?.kind === 'rel' && extraSel.id === e.relId
        const data: PathEdgeData = {
          e,
          selected,
          ghost: !!ghost && (ghost.has(e.target) || (isRel && ghost.has(e.source))),
          editing: isRel && editing?.kind === 'rel' && editing.id === e.relId,
          selectionColor: theme.selection,
          labelBg: layout.canvas,
          labelText: theme.dark ? '#F1F1F3' : '#2A2F3A',
        }
        return {
          id: e.id,
          source: e.source,
          target: e.target,
          type: 'path',
          data,
          selectable: isRel,
          focusable: false,
          interactionWidth: isRel ? 16 : 0,
          zIndex: 0,
        }
      }),
    [layout, extraSel, editing, theme, ghost],
  )

  // ---------- fit & follow ----------
  useEffect(() => {
    if (!fitRequest) return
    const z = useStore.getState().prefs.zoom
    // "Fit" frames the whole map; a fixed zoom centres the map at that size.
    const t = window.setTimeout(() => rf.fitView(z === 'fit' ? { padding: 0.18, duration: 350, maxZoom: 1.1 } : { padding: 0.18, duration: 350, minZoom: Number(z), maxZoom: Number(z) }), 30)
    return () => window.clearTimeout(t)
  }, [fitRequest, rf])

  const structure = sheet.settings.structure
  const firstRun = useRef(true)
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false
      return
    }
    const t = window.setTimeout(() => rf.fitView({ padding: 0.18, duration: 400, maxZoom: 1.1 }), 30)
    return () => window.clearTimeout(t)
  }, [structure, rf])

  const ensureVisible = useCallback(
    (id: string) => {
      const b = layoutRef.current.boxes[id]
      const el = wrapRef.current
      if (!b || !el) return
      const rect = el.getBoundingClientRect()
      const tl = rf.flowToScreenPosition({ x: b.x - b.w / 2, y: b.y - b.h / 2 })
      const br = rf.flowToScreenPosition({ x: b.x + b.w / 2, y: b.y + b.h / 2 })
      const m = 60
      if (tl.x < rect.left + m || tl.y < rect.top + m || br.x > rect.right - m || br.y > rect.bottom - m) {
        rf.setCenter(b.x, b.y, { zoom: rf.getZoom(), duration: 220 })
      }
    },
    [rf],
  )
  useEffect(() => {
    if (focusRequest) ensureVisible(focusRequest.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest])
  useEffect(() => {
    if (selectedIds.length === 1) ensureVisible(selectedIds[0])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIds])

  // ---------- Space: tap edits (see useKeyboard); React Flow's own hold-Space-and-drag pans ----------
  // Only tracked so a Space+drag pan doesn't also draw a selection box.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isTypingTarget(e.target)) spaceRef.current = true
    }
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') spaceRef.current = false
    }
    const blur = () => {
      spaceRef.current = false
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  }, [])

  // ---------- hit testing for drops ----------
  const hitTest = useCallback(
    (clientX: number, clientY: number, exclude: Set<string>): Drop => {
      const l = layoutRef.current
      const p = rf.screenToFlowPosition({ x: clientX, y: clientY })
      const sh = activeSheet(useStore.getState().file)
      // free positioning: only dropping right onto a topic re-parents; anywhere else just moves
      const free = !!sh.settings.freeLayout
      for (const id of l.order) {
        if (exclude.has(id)) continue
        const b = l.boxes[id]
        const pad = free ? 0 : 10
        if (p.x < b.x - b.w / 2 - pad || p.x > b.x + b.w / 2 + pad || p.y < b.y - b.h / 2 - pad || p.y > b.y + b.h / 2 + pad) continue
        const parentId = sh.nodes[id]?.parentId
        if (!parentId || free) return { id, zone: 'into' }
        const parentDir = l.boxes[parentId]?.badgeSide
        const vertical = !(parentDir === 'down' || parentDir === 'up') || l.boxes[parentId] === undefined
        const t = vertical ? (p.y - (b.y - b.h / 2)) / b.h : (p.x - (b.x - b.w / 2)) / b.w
        if (t < 0.22) return { id, zone: 'before' }
        if (t > 0.78) return { id, zone: 'after' }
        return { id, zone: 'into' }
      }
      return null
    },
    [rf],
  )

  // ---------- pointer: drag topics, marquee on empty canvas ----------
  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (e.button !== 0 || spaceRef.current) return
      const t = e.target as HTMLElement
      const st = useStore.getState()

      // relationship: drag one of its handles, or the line itself, to bend it out of the way.
      // Its ends stay attached to their topics, sliding round their edges as the curve changes.
      const handleEl = t.closest('[data-relhandle]') as HTMLElement | null
      const relEl = handleEl ?? t.closest('[data-relid]')
      if (relEl && !st.relMode) {
        const relId = relEl.getAttribute('data-relid')!
        const which = handleEl?.dataset.relhandle
        const l = layoutRef.current
        const rel = activeSheet(st.file).relationships.find((r) => r.id === relId)
        const edge = l.edges.find((x) => x.relId === relId)
        const a = rel && l.boxes[rel.from]
        const b = rel && l.boxes[rel.to]
        if (!rel || !edge?.ctrl || !a || !b) return
        const start = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY })
        const { c1: C1, c2: C2 } = edge.ctrl
        let active = false
        let latest: { c1: { x: number; y: number }; c2: { x: number; y: number } } | null = null
        const move = (ev: PointerEvent) => {
          if (!active) {
            if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 4) return
            active = true
            useStore.getState().commitEdit()
            useStore.getState().selectExtra({ kind: 'rel', id: relId })
          }
          const p = rf.screenToFlowPosition({ x: ev.clientX, y: ev.clientY })
          // a curve's middle moves ¾ as far as its control points, so scale up to keep it under the pointer
          const k = which ? 1 : 4 / 3
          const dx = (p.x - start.x) * k
          const dy = (p.y - start.y) * k
          const n1 = which === '2' ? C1 : [C1[0] + dx, C1[1] + dy]
          const n2 = which === '1' ? C2 : [C2[0] + dx, C2[1] + dy]
          latest = {
            c1: { x: Math.round(n1[0] - a.x), y: Math.round(n1[1] - a.y) },
            c2: { x: Math.round(n2[0] - b.x), y: Math.round(n2[1] - b.y) },
          }
          setRelBend({ id: relId, ...latest })
        }
        const up = () => {
          window.removeEventListener('pointermove', move)
          window.removeEventListener('pointerup', up)
          if (!active) return
          suppressPaneClick.current = true
          window.setTimeout(() => (suppressPaneClick.current = false), 50)
          setRelBend(null)
          if (latest) useStore.getState().updateRelationship(relId, latest) // one undo step
        }
        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', up)
        return
      }

      if (t.closest('.nodrag') || t.closest('textarea, input, button')) return
      const nodeEl = t.closest('.react-flow__node') as HTMLElement | null

      if (nodeEl) {
        if (!nodeEl.classList.contains('react-flow__node-topic')) return
        const id = nodeEl.dataset.id!
        const sh = activeSheet(st.file)
        const b = layoutRef.current.boxes[id]
        if (!b || id === sh.rootId || st.relMode || st.editing?.id === id) return
        const start = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY })
        const offX = start.x - (b.x - b.w / 2)
        const offY = start.y - (b.y - b.h / 2)
        // Grabbing one of several highlighted topics carries all of them (except the main central topic,
        // and topics already inside another highlighted one — they travel with it).
        const l0 = layoutRef.current
        const selNow = st.selectedIds.filter((s) => sh.nodes[s] && l0.boxes[s])
        let group = [id]
        if (selNow.length > 1 && selNow.includes(id)) {
          const picked = new Set(selNow.filter((s) => s !== sh.rootId))
          const inside = (s: string) => {
            for (let p = sh.nodes[s]?.parentId; p; p = sh.nodes[p]?.parentId) if (picked.has(p)) return true
            return false
          }
          // keep the order you see them in: top to bottom, then left to right
          const pos = (s: string) => l0.boxes[s]
          group = [...picked]
            .filter((s) => !inside(s))
            .sort((a, c) => Math.round(pos(a).y - pos(c).y) || pos(a).x - pos(c).x)
        }
        const sub = new Set(group.flatMap((g) => [g, ...descendants(sh, g)]))
        // the carried topics are stacked in reading order, lined up on the grabbed topic
        const gap = 8
        const tops: number[] = []
        let acc = 0
        for (const g of group) {
          tops.push(acc)
          acc += l0.boxes[g].h + gap
        }
        const grabTop = tops[group.indexOf(id)]
        const free = !!sh.settings.freeLayout
        // free positioning keeps the topics where they are relative to each other
        const items: DragItem[] = group.map((g, i) => ({
          id: g,
          ox: free ? l0.boxes[g].x - l0.boxes[g].w / 2 - (b.x - b.w / 2) : 0,
          oy: free ? l0.boxes[g].y - l0.boxes[g].h / 2 - (b.y - b.h / 2) : tops[i] - grabTop,
          hidden: descendants(sh, g).length,
        }))
        let active = false
        let currentDrop: Drop = null
        let last = { x: b.x - b.w / 2, y: b.y - b.h / 2 }
        const move = (ev: PointerEvent) => {
          if (!active) {
            if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 5) return
            active = true
            st.commitEdit()
            if (!useStore.getState().selectedIds.includes(id)) useStore.getState().select([id])
            setGhost(sub)
          }
          const p = rf.screenToFlowPosition({ x: ev.clientX, y: ev.clientY })
          last = { x: p.x - offX, y: p.y - offY }
          setDrag({ id, ...last, items })
          currentDrop = hitTest(ev.clientX, ev.clientY, sub)
          setDrop((cur) => (cur?.id === currentDrop?.id && cur?.zone === currentDrop?.zone ? cur : currentDrop))
        }
        const up = () => {
          window.removeEventListener('pointermove', move)
          window.removeEventListener('pointerup', up)
          if (!active) return
          suppressPaneClick.current = true
          window.setTimeout(() => (suppressPaneClick.current = false), 50)
          setDrag(null)
          setGhost(null)
          setDrop(null)
          const s2 = useStore.getState()
          const sh2 = activeSheet(s2.file)
          const moving = new Set(group)
          if (currentDrop && !sub.has(currentDrop.id)) {
            if (currentDrop.zone === 'into') s2.moveNodes(group, currentDrop.id)
            else {
              const target = sh2.nodes[currentDrop.id]
              if (target?.parentId) {
                const siblings = sh2.nodes[target.parentId].children.filter((c) => !moving.has(c))
                const idx = siblings.indexOf(target.id) + (currentDrop.zone === 'after' ? 1 : 0)
                s2.moveNodes(group, target.parentId, idx)
              }
            }
          } else {
            // extra central topics can be placed freely, where their previews were shown
            const moves = items
              .filter((it) => sh2.nodes[it.id] && !sh2.nodes[it.id].parentId)
              .map((it) => {
                const bx = layoutRef.current.boxes[it.id]
                return { id: it.id, x: last.x + it.ox + bx.w / 2, y: last.y + it.oy + bx.h / 2 }
              })
            if (moves.length) s2.setFloatingPositions(moves)
            // free positioning: everything else lands where it was dropped
            if (sh2.settings.freeLayout) {
              const nudges = items
                .filter((it) => sh2.nodes[it.id]?.parentId)
                .map((it) => {
                  const bx = layoutRef.current.boxes[it.id]
                  return { id: it.id, dx: last.x + it.ox - (bx.x - bx.w / 2), dy: last.y + it.oy - (bx.y - bx.h / 2) }
                })
              if (nudges.length) s2.nudgeNodes(nudges)
            }
          }
        }
        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', up)
        return
      }

      if (!t.closest('.react-flow__pane')) return
      const rect = wrapRef.current!.getBoundingClientRect()
      const additive = e.shiftKey || e.metaKey || e.ctrlKey
      const x0 = e.clientX - rect.left
      const y0 = e.clientY - rect.top
      let active = false
      const move = (ev: PointerEvent) => {
        const x1 = ev.clientX - rect.left
        const y1 = ev.clientY - rect.top
        if (!active && Math.hypot(x1 - x0, y1 - y0) < 4) return
        active = true
        setMarquee({ x0, y0, x1, y1 })
      }
      const up = (ev: PointerEvent) => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', up)
        setMarquee(null)
        if (!active) return
        suppressPaneClick.current = true
        window.setTimeout(() => (suppressPaneClick.current = false), 50)
        const a = rf.screenToFlowPosition({ x: Math.min(e.clientX, ev.clientX), y: Math.min(e.clientY, ev.clientY) })
        const z = rf.screenToFlowPosition({ x: Math.max(e.clientX, ev.clientX), y: Math.max(e.clientY, ev.clientY) })
        const l = layoutRef.current
        const hits = l.order.filter((id) => {
          const b = l.boxes[id]
          return b.x + b.w / 2 >= a.x && b.x - b.w / 2 <= z.x && b.y + b.h / 2 >= a.y && b.y - b.h / 2 <= z.y
        })
        const s2 = useStore.getState()
        s2.commitEdit()
        const next = additive ? [...new Set([...s2.selectedIds, ...hits])] : hits
        if (next.length) s2.select(next)
        else s2.clearSelection()
      }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up)
    },
    [rf, hitTest],
  )

  // ---------- clicks ----------
  const onNodeClick: NodeMouseHandler = useCallback((e, node) => {
    const st = useStore.getState()
    if (node.type === 'summary') {
      st.commitEdit()
      st.selectExtra({ kind: 'summary', id: node.id })
      return
    }
    if (st.relMode) {
      st.finishRelationship(node.id)
      return
    }
    if (st.editing && st.editing.id === node.id) return
    st.commitEdit()
    st.select([node.id], e.shiftKey || e.metaKey || e.ctrlKey)
  }, [])

  const onNodeDoubleClick: NodeMouseHandler = useCallback((_e, node) => {
    const st = useStore.getState()
    if (node.type === 'summary') {
      st.selectExtra({ kind: 'summary', id: node.id })
      st.startEdit(node.id, 'summary')
      return
    }
    st.select([node.id])
    st.startEdit(node.id, 'node')
  }, [])

  const onPaneClick = useCallback(() => {
    if (suppressPaneClick.current) return
    const st = useStore.getState()
    st.commitEdit()
    st.clearSelection()
  }, [])

  // double-click empty canvas: new central topic right there
  const onDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      const t = e.target as HTMLElement
      if (!t.classList.contains('react-flow__pane')) return
      const p = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY })
      useStore.getState().addCentralTopic({ x: Math.round(p.x), y: Math.round(p.y) })
    },
    [rf],
  )

  // right-click empty canvas: a menu (or, if chosen in Settings, a new central topic right there)
  const onPaneContextMenu = useCallback(
    (e: React.MouseEvent | MouseEvent) => {
      e.preventDefault()
      const st = useStore.getState()
      if (st.relMode) return
      st.commitEdit()
      const p = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY })
      const at = { x: Math.round(p.x), y: Math.round(p.y) }
      if (st.prefs.rightClick === 'topic') return st.addCentralTopic(at)
      openContextMenu({ kind: 'pane', x: e.clientX, y: e.clientY, at })
    },
    [rf],
  )

  // right-click a topic: select it (keeping a selection it's part of) and show what can be done with it
  const onNodeContextMenu: NodeMouseHandler = useCallback((e, node) => {
    e.preventDefault()
    if (node.type === 'summary') return
    const st = useStore.getState()
    if (st.relMode) return
    st.commitEdit()
    if (!st.selectedIds.includes(node.id)) st.select([node.id])
    openContextMenu({ kind: 'node', id: node.id, x: e.clientX, y: e.clientY })
  }, [])

  const onEdgeClick = useCallback((e: React.MouseEvent, edge: Edge) => {
    const d = edge.data as PathEdgeData
    if (d.e.kind !== 'relationship') return
    e.stopPropagation()
    useStore.getState().commitEdit()
    useStore.getState().selectExtra({ kind: 'rel', id: d.e.relId! })
  }, [])
  const onEdgeDoubleClick = useCallback((e: React.MouseEvent, edge: Edge) => {
    const d = edge.data as PathEdgeData
    if (d.e.kind !== 'relationship') return
    e.stopPropagation()
    useStore.getState().selectExtra({ kind: 'rel', id: d.e.relId! })
    useStore.getState().startEdit(d.e.relId!, 'rel')
  }, [])

  // ---------- drag preview ----------
  let preview: React.ReactNode = null
  if (drag) {
    const target = drop ? (drop.zone === 'into' ? layout.boxes[drop.id] : layout.boxes[sheet.nodes[drop.id]?.parentId ?? '']) : undefined
    const shown = drag.items
      .map((it) => ({ it, box: layout.boxes[it.id], x: drag.x + it.ox, y: drag.y + it.oy }))
      .filter((p) => p.box)
    preview = (
      <ViewportPortal>
        {target && (
          <svg className="pointer-events-none absolute left-0 top-0 overflow-visible" width={1} height={1} style={{ zIndex: 999 }}>
            {shown.map(({ it, box, x, y }) => {
              const color = drop!.zone === 'into' && target.depth > 0 ? target.branchColor : box.branchColor
              return (
                <path
                  key={it.id}
                  d={previewPath(target, x, y, box.w, box.h)}
                  fill="none"
                  stroke={color}
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  strokeLinecap="round"
                />
              )
            })}
          </svg>
        )}
        {shown.map(({ it, box, x, y }) => (
          <div
            key={it.id}
            className="pointer-events-none absolute left-0 top-0"
            style={{ transform: `translate(${x}px, ${y}px)`, width: box.w, height: box.h, zIndex: 1000 }}
            data-testid="drag-preview"
          >
            <NodePreview box={box} hiddenCount={it.hidden} />
          </div>
        ))}
      </ViewportPortal>
    )
  }

  const s = sheet.settings
  const canvas = layout.canvas
  return (
    <div
      ref={wrapRef}
      className={`absolute inset-0 ${drag ? 'dragging-topic' : ''}`}
      style={{ background: canvas }}
      data-testid="map-canvas"
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodeClick={onNodeClick}
        onNodeDoubleClick={onNodeDoubleClick}
        onPaneClick={onPaneClick}
        onPaneContextMenu={onPaneContextMenu}
        onNodeContextMenu={onNodeContextMenu}
        onEdgeClick={onEdgeClick}
        onEdgeDoubleClick={onEdgeDoubleClick}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        selectNodesOnDrag={false}
        panOnDrag={[1]}
        panOnScroll
        zoomOnScroll={false}
        zoomOnPinch
        zoomOnDoubleClick={false}
        zoomActivationKeyCode={['Meta', 'Control']}
        deleteKeyCode={null}
        selectionKeyCode={null}
        multiSelectionKeyCode={null}
        disableKeyboardA11y
        minZoom={0.1}
        maxZoom={3}
        fitView
        fitViewOptions={{ padding: 0.18, maxZoom: 1.1 }}
        proOptions={{ hideAttribution: true }}
        colorMode={theme.dark ? 'dark' : 'light'}
        style={{ background: canvas }}
      >
        {s.dotGrid && (
          <Background
            variant={theme.grid === 'lines' ? BackgroundVariant.Lines : BackgroundVariant.Dots}
            gap={theme.grid === 'lines' ? 28 : 22}
            size={theme.grid === 'lines' ? 1 : 1.6}
            color={s.background ? mix(theme.dark ? '#FFFFFF' : '#000000', s.background, 0.12) : theme.gridColor}
            bgColor={canvas}
          />
        )}
        {preview}
        {extraSel?.kind === 'rel' && !relMode && (() => {
          const relEdge = layout.edges.find((x) => x.relId === extraSel.id)
          return relEdge ? <RelHandles edge={relEdge} color={theme.selection} /> : null
        })()}
      </ReactFlow>
      {marquee && (
        <div
          className="pointer-events-none absolute z-30 rounded-[3px]"
          style={{
            left: Math.min(marquee.x0, marquee.x1),
            top: Math.min(marquee.y0, marquee.y1),
            width: Math.abs(marquee.x1 - marquee.x0),
            height: Math.abs(marquee.y1 - marquee.y0),
            border: `1px solid ${theme.selection}`,
            background: `${theme.selection}1f`,
          }}
          data-testid="marquee"
        />
      )}
    </div>
  )
}
