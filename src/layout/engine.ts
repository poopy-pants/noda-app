/**
 * Deterministic, collision-free layout for the five structures.
 * d3-hierarchy provides the tree model and traversal; custom coordinate mappers
 * then pack each subtree as a bounding "block" so nothing overlaps.
 */
import { hierarchy, type HierarchyNode } from 'd3-hierarchy'
import type { ConnectorId, LineWidthId, NodeItem, ShapeId, Sheet, StructureId } from '../model/types'
import { FONTS, mix, paletteById, readableOn, themeById, type LevelStyle, type Paint, type Theme } from '../model/themes'
import { fontString, wrapText } from './measure'
import { isCheckItem, isDone, progressOf } from '../model/checklist'

export type Dir = 'right' | 'left' | 'down' | 'up'

export interface Box {
  id: string
  kind: 'node' | 'summary'
  x: number
  y: number
  w: number
  h: number
  depth: number
  branchColor: string
  fill: string
  border: string
  borderWidth: number
  textColor: string
  fontSize: number
  fontWeight: number
  italic: boolean
  strike: boolean
  underline: boolean
  align: 'left' | 'center' | 'right'
  shape: ShapeId
  fontFamily: string
  lines: string[]
  lineHeight: number
  padX: number
  padY: number
  markers: string[]
  sticker?: string
  /** Set when the parent is a checklist: whether this item is ticked. */
  check?: boolean
  /** Set when this topic is a checklist. */
  progress?: { done: number; total: number }
  /** Width taken by the checkbox + progress ring + markers in front of the text. */
  leadW: number
  descendantCount: number
  hasChildren: boolean
  collapsed: boolean
  badgeSide: Dir
}

export interface EdgeOut {
  id: string
  source: string
  target: string
  path: string
  color: string
  width: number
  kind: 'branch' | 'spine' | 'relationship' | 'summary'
  dashed?: boolean
  arrow?: { x: number; y: number; angle: number }
  label?: { x: number; y: number; text: string }
  relId?: string
  /** Relationship curve geometry, for the drag handles: start, control points, end. */
  ctrl?: { p0: [number, number]; c1: [number, number]; c2: [number, number]; p3: [number, number] }
}

export interface LayoutResult {
  boxes: Record<string, Box>
  order: string[]
  summaries: Box[]
  edges: EdgeOut[]
  bounds: { x0: number; y0: number; x1: number; y1: number }
  theme: Theme
  canvas: string
}

const MAX_W = { root: 380, main: 300, sub: 320 }
const PAD = { root: [24, 14], main: [16, 9], sub: [11, 6] } as const
const LINE_W: Record<LineWidthId, [number, number]> = { thin: [2, 1.2], default: [3, 1.6], thick: [4.5, 2.6] }

interface Ctx {
  sheet: Sheet
  structure: StructureId
  theme: Theme
  boxes: Record<string, Box>
  childDir: Record<string, Dir | 'bone' | 'stalk' | 'mixed'>
  stack: Record<string, boolean>
  side: Record<string, Dir>
  edges: EdgeOut[]
  extents: { x0: number; y0: number; x1: number; y1: number }
  gapScale: number
  connector: ConnectorId
  lineWidth: LineWidthId
}

const visibleKids = (n: NodeItem) => (n.collapsed ? [] : n.children)

function resolvePaint(p: Paint, branch: string, canvas: string, amount = 0.22) {
  if (p === 'branch') return branch
  if (p === 'mix') return mix(branch, canvas, amount)
  if (p === 'none') return 'transparent'
  return p
}

export const CHECK_W = 22
export const RING_W = 28

function makeBox(
  node: NodeItem,
  depth: number,
  branch: string,
  theme: Theme,
  canvas: string,
  family: string,
  textOverride: string | undefined,
  descendantCount: number,
  widthOverride?: number,
  checkInfo: { check?: boolean; progress?: { done: number; total: number } } = {},
): Box {
  const levelKey = depth === 0 ? 'root' : depth === 1 ? 'main' : 'sub'
  const level: LevelStyle = theme[levelKey]
  const st = node.style ?? {}
  const shape = st.shape ?? level.shape
  const fill = st.fill ?? resolvePaint(level.fill, branch, canvas, level.mix)
  let border = st.border ?? resolvePaint(level.border, branch, canvas, level.mix)
  if (shape === 'underline' && border === 'transparent') border = branch
  const effectiveFill = shape === 'underline' ? 'transparent' : fill
  const behind = effectiveFill === 'transparent' ? canvas : effectiveFill
  const textColor = st.textColor ?? (level.text === 'auto' ? readableOn(behind) : level.text)
  const fontSize = st.fontSize ?? level.fontSize
  const fontWeight = st.bold === true ? 700 : st.bold === false ? 400 : level.weight
  const italic = !!st.italic
  const text = textOverride ?? node.text
  const checkW = (checkInfo.check !== undefined ? CHECK_W : 0) + (checkInfo.progress ? RING_W : 0)
  const markersW0 = ((node.markers ?? []).length ? (node.markers ?? []).length * 22 + 2 : 0) + checkW
  const pad0 = shape === 'underline' ? 4 : PAD[levelKey][0] + (shape === 'pill' ? 6 : 0)
  // A user-set width ("Length") fixes the topic width and wraps the text inside it
  const fixedW = widthOverride ?? st.width
  const maxW = fixedW ? Math.max(24, fixedW - pad0 * 2 - 2 - markersW0) : MAX_W[levelKey]
  const wrapped = wrapText(text + (textOverride !== undefined ? ' ' : ''), fontString(fontSize, fontWeight, family, italic), maxW)
  const lineHeight = Math.round(fontSize * 1.32)
  const markers = node.markers ?? []
  let [padX, padY]: number[] = [...PAD[levelKey]]
  if (shape === 'underline') {
    padX = 4
    padY = 5
  }
  if (shape === 'pill') padX += 6
  const markersW = (markers.length ? markers.length * 22 + 2 : 0) + checkW
  const textH = Math.max(wrapped.lines.length * lineHeight, markers.length || checkInfo.check !== undefined ? 18 : 0, checkInfo.progress ? 22 : 0)
  const stickerH = node.sticker ? 46 : 0
  const contentW = fixedW ? fixedW - padX * 2 - 2 : Math.max(wrapped.width + markersW, node.sticker ? 40 : 0, 12)
  const contentH = textH + stickerH
  let w = Math.ceil(contentW + padX * 2 + 2)
  let h = Math.ceil(contentH + padY * 2)
  if (shape === 'diamond') {
    w = Math.ceil(contentW * 1.5 + padX * 2 + 16)
    h = Math.ceil(contentH * 1.9 + padY * 2 + 12)
  }
  const borderWidth = border === 'transparent' ? 0 : shape === 'underline' ? 2 : depth === 0 ? 2.5 : depth === 1 ? 2 : 1.5
  return {
    id: node.id,
    kind: 'node',
    x: 0,
    y: 0,
    w: Math.max(w, 40),
    h,
    depth,
    branchColor: branch,
    fill: effectiveFill,
    border,
    borderWidth,
    textColor,
    fontSize,
    fontWeight,
    italic,
    strike: !!st.strike,
    underline: !!st.underline,
    align: st.align ?? (wrapped.lines.length > 1 ? 'left' : 'center'),
    shape,
    fontFamily: family,
    lines: wrapped.lines,
    lineHeight,
    padX,
    padY,
    markers,
    sticker: node.sticker,
    check: checkInfo.check,
    progress: checkInfo.progress,
    leadW: markersW,
    descendantCount,
    hasChildren: node.children.length > 0,
    collapsed: !!node.collapsed && node.children.length > 0,
    badgeSide: 'right',
  }
}

// ---------- blocks ----------
interface Block {
  x0: number
  y0: number
  x1: number
  y1: number
  pos: [string, number, number][]
}

const overrideDir = (n: NodeItem): Dir | undefined =>
  n.layout === 'logic-right' ? 'right' : n.layout === 'logic-left' ? 'left' : n.layout === 'tree' ? 'down' : undefined

function hGap(ctx: Ctx, depth: number) {
  return (depth === 0 ? 64 : depth === 1 ? 38 : 28) * ctx.gapScale
}
function vGap(ctx: Ctx, childDepth: number) {
  return (childDepth <= 1 ? 22 : 10) * ctx.gapScale
}

function blockFor(id: string, dir: Dir, ctx: Ctx): Block {
  const b = ctx.boxes[id]
  const n = ctx.sheet.nodes[id]
  const hw = b.w / 2
  const hh = b.h / 2
  const blk: Block = { x0: -hw, y0: -hh, x1: hw, y1: hh, pos: [[id, 0, 0]] }
  const myDir = overrideDir(n) ?? dir
  ctx.childDir[id] = myDir
  b.badgeSide = myDir
  const kids = visibleKids(n)
  if (!kids.length) return blk
  const childBlocks = kids.map((k) => blockFor(k, myDir, ctx))
  const add = (cb: Block, cx: number, cy: number) => {
    for (const [i, x, y] of cb.pos) blk.pos.push([i, x + cx, y + cy])
    blk.x0 = Math.min(blk.x0, cb.x0 + cx)
    blk.x1 = Math.max(blk.x1, cb.x1 + cx)
    blk.y0 = Math.min(blk.y0, cb.y0 + cy)
    blk.y1 = Math.max(blk.y1, cb.y1 + cy)
  }
  if (myDir === 'right' || myDir === 'left') {
    const vg = vGap(ctx, b.depth + 1)
    const hg = hGap(ctx, b.depth)
    const total = childBlocks.reduce((s, cb) => s + (cb.y1 - cb.y0), 0) + vg * (childBlocks.length - 1)
    let cur = -total / 2
    for (const cb of childBlocks) {
      const cy = cur - cb.y0
      const cx = myDir === 'right' ? hw + hg - cb.x0 : -hw - hg - cb.x1
      add(cb, cx, cy)
      cur += cb.y1 - cb.y0 + vg
    }
  } else {
    const stack = b.depth > 0 && kids.every((k) => visibleKids(ctx.sheet.nodes[k]).length === 0)
    ctx.stack[id] = stack
    if (stack) {
      const indent = Math.min(26, hw) + 14
      const sv = 10 * ctx.gapScale
      let cur = myDir === 'down' ? hh + 16 * ctx.gapScale : -hh - 16 * ctx.gapScale
      for (const cb of childBlocks) {
        const cx = -hw + indent - cb.x0
        if (myDir === 'down') {
          const cy = cur - cb.y0
          add(cb, cx, cy)
          cur += cb.y1 - cb.y0 + sv
        } else {
          const cy = cur - cb.y1
          add(cb, cx, cy)
          cur -= cb.y1 - cb.y0 + sv
        }
      }
    } else {
      const lv = (b.depth === 0 ? 56 : 44) * ctx.gapScale
      const hg = (b.depth === 0 ? 30 : 20) * ctx.gapScale
      const total = childBlocks.reduce((s, cb) => s + (cb.x1 - cb.x0), 0) + hg * (childBlocks.length - 1)
      let cur = -total / 2
      for (const cb of childBlocks) {
        const cx = cur - cb.x0
        const cy = myDir === 'down' ? hh + lv - cb.y0 : -hh - lv - cb.y1
        add(cb, cx, cy)
        cur += cb.x1 - cb.x0 + hg
      }
    }
  }
  return blk
}

function place(blk: Block, ox: number, oy: number, ctx: Ctx) {
  for (const [id, x, y] of blk.pos) {
    ctx.boxes[id].x = x + ox
    ctx.boxes[id].y = y + oy
  }
}

// ---------- connectors ----------
const f = (n: number) => Math.round(n * 10) / 10

function hPath(sx: number, sy: number, ex: number, ey: number, kind: ConnectorId) {
  if (kind === 'straight') return `M${f(sx)},${f(sy)} L${f(ex)},${f(ey)}`
  if (kind === 'curve') {
    const mx = sx + (ex - sx) / 2
    return `M${f(sx)},${f(sy)} C${f(mx)},${f(sy)} ${f(sx + (ex - sx) * 0.3)},${f(ey)} ${f(ex)},${f(ey)}`
  }
  const sign = ex >= sx ? 1 : -1
  const tx = sx + sign * Math.min(16, Math.abs(ex - sx) / 2)
  const dy = ey - sy
  if (Math.abs(dy) < 1) return `M${f(sx)},${f(sy)} L${f(ex)},${f(ey)}`
  const r = Math.min(8, Math.abs(dy) / 2, Math.abs(ex - tx))
  const vs = dy > 0 ? 1 : -1
  return `M${f(sx)},${f(sy)} H${f(tx)} V${f(ey - vs * r)} Q${f(tx)},${f(ey)} ${f(tx + sign * r)},${f(ey)} H${f(ex)}`
}

function vPath(sx: number, sy: number, ex: number, ey: number, kind: ConnectorId) {
  if (kind === 'straight') return `M${f(sx)},${f(sy)} L${f(ex)},${f(ey)}`
  const my = sy + (ey - sy) / 2
  if (kind === 'curve') return `M${f(sx)},${f(sy)} C${f(sx)},${f(my)} ${f(ex)},${f(my)} ${f(ex)},${f(ey)}`
  const dx = ex - sx
  if (Math.abs(dx) < 1) return `M${f(sx)},${f(sy)} L${f(ex)},${f(ey)}`
  const vs = ey >= sy ? 1 : -1
  const r = Math.min(8, Math.abs(dx) / 2, Math.abs(ey - my))
  const hs = dx > 0 ? 1 : -1
  return `M${f(sx)},${f(sy)} V${f(my - vs * r)} Q${f(sx)},${f(my)} ${f(sx + hs * r)},${f(my)} H${f(ex - hs * r)} Q${f(ex)},${f(my)} ${f(ex)},${f(my + vs * r)} V${f(ey)}`
}

/** Vertical stalk then horizontal into the child (indented lists, timeline events). */
function stalkPath(sx: number, sy: number, ex: number, ey: number, kind: ConnectorId) {
  if (kind === 'straight') return `M${f(sx)},${f(sy)} L${f(ex)},${f(ey)}`
  if (kind === 'curve') return `M${f(sx)},${f(sy)} Q${f(sx)},${f(ey)} ${f(ex)},${f(ey)}`
  const vs = ey >= sy ? 1 : -1
  const hs = ex >= sx ? 1 : -1
  const r = Math.min(8, Math.abs(ey - sy) / 2, Math.abs(ex - sx) / 2)
  return `M${f(sx)},${f(sy)} V${f(ey - vs * r)} Q${f(sx)},${f(ey)} ${f(sx + hs * r)},${f(ey)} H${f(ex)}`
}

function edgeWidth(ctx: Ctx, parent: NodeItem, parentDepth: number) {
  const lw = LINE_W[parent.style?.lineWidth ?? ctx.lineWidth]
  return parentDepth === 0 ? lw[0] : lw[1]
}

function attachIn(c: Box, from: Dir): [number, number] {
  const under = c.shape === 'underline'
  switch (from) {
    case 'right':
      return [c.x - c.w / 2, under ? c.y + c.h / 2 : c.y]
    case 'left':
      return [c.x + c.w / 2, under ? c.y + c.h / 2 : c.y]
    case 'down':
      return [c.x, c.y - c.h / 2]
    case 'up':
      return [c.x, c.y + c.h / 2]
  }
}

function attachOut(p: Box, dir: Dir): [number, number] {
  const under = p.shape === 'underline'
  switch (dir) {
    case 'right':
      return [p.x + p.w / 2, under ? p.y + p.h / 2 : p.y]
    case 'left':
      return [p.x - p.w / 2, under ? p.y + p.h / 2 : p.y]
    case 'down':
      return [p.x, p.y + p.h / 2]
    case 'up':
      return [p.x, p.y - p.h / 2]
  }
}

function genericEdges(id: string, ctx: Ctx) {
  const n = ctx.sheet.nodes[id]
  const p = ctx.boxes[id]
  const dir = ctx.childDir[id]
  for (const k of visibleKids(n)) {
    const c = ctx.boxes[k]
    const connector = n.style?.connector ?? ctx.connector
    let path = ''
    if (dir === 'right' || dir === 'left') {
      const [sx, sy] = attachOut(p, dir)
      const [ex, ey] = attachIn(c, dir)
      path = hPath(sx, sy, ex, ey, connector)
    } else if (dir === 'down' || dir === 'up') {
      if (ctx.stack[id]) {
        const sx = p.x - p.w / 2 + Math.min(26, p.w / 2) / 1.6
        const sy = dir === 'down' ? p.y + p.h / 2 : p.y - p.h / 2
        const [ex, ey] = attachIn(c, 'right')
        path = stalkPath(sx, sy, ex, ey, connector)
      } else {
        const [sx, sy] = attachOut(p, dir)
        const [ex, ey] = attachIn(c, dir)
        path = vPath(sx, sy, ex, ey, connector)
      }
    }
    if (path) ctx.edges.push({ id: `e:${id}:${k}`, source: id, target: k, path, color: c.branchColor, width: edgeWidth(ctx, n, p.depth), kind: 'branch' })
    genericEdges(k, ctx)
  }
}

// ---------- structures ----------
function layoutMindmap(ctx: Ctx, balanced: boolean) {
  const { sheet } = ctx
  const root = ctx.boxes[sheet.rootId]
  const kids = visibleKids(sheet.nodes[sheet.rootId])
  ctx.childDir[root.id] = 'mixed'
  root.badgeSide = 'right'
  if (!kids.length) return
  const heights = kids.map((k) => {
    const b = blockFor(k, 'right', ctx)
    return b.y1 - b.y0
  })
  let split = Math.ceil(kids.length / 2)
  if (balanced && kids.length > 1) {
    const total = heights.reduce((a, b) => a + b, 0)
    let best = Infinity
    let acc = 0
    for (let i = 1; i <= kids.length; i++) {
      acc += heights[i - 1]
      const diff = Math.abs(acc - (total - acc))
      if (diff < best) {
        best = diff
        split = i
      }
    }
  }
  const right = kids.slice(0, split)
  const left = kids.slice(split).reverse()
  const hg = hGap(ctx, 0)
  const vg = vGap(ctx, 1) + 6
  const column = (ids: string[], dir: Dir) => {
    const blocks = ids.map((k) => blockFor(k, dir, ctx))
    const total = blocks.reduce((s, b) => s + (b.y1 - b.y0), 0) + vg * (blocks.length - 1)
    let cur = -total / 2
    blocks.forEach((b, i) => {
      ctx.side[ids[i]] = dir
      const cy = cur - b.y0
      const cx = dir === 'right' ? root.w / 2 + hg - b.x0 : -root.w / 2 - hg - b.x1
      place(b, cx, cy, ctx)
      cur += b.y1 - b.y0 + vg
    })
  }
  column(right, 'right')
  column(left, 'left')
  const rootNode = sheet.nodes[root.id]
  for (const k of kids) {
    const dir = ctx.side[k]
    const c = ctx.boxes[k]
    const connector = rootNode.style?.connector ?? ctx.connector
    const sx = dir === 'right' ? root.x + root.w / 2 - (connector === 'curve' ? Math.min(30, root.w / 4) : 0) : root.x - root.w / 2 + (connector === 'curve' ? Math.min(30, root.w / 4) : 0)
    const [ex, ey] = attachIn(c, dir)
    const path = hPath(sx, root.y, ex, ey, connector)
    ctx.edges.push({ id: `e:${root.id}:${k}`, source: root.id, target: k, path, color: c.branchColor, width: edgeWidth(ctx, rootNode, 0), kind: 'branch' })
    genericEdges(k, ctx)
  }
}

function layoutDirectional(ctx: Ctx, dir: Dir) {
  const blk = blockFor(ctx.sheet.rootId, dir, ctx)
  place(blk, 0, 0, ctx)
  genericEdges(ctx.sheet.rootId, ctx)
}

function layoutTimeline(ctx: Ctx) {
  const { sheet } = ctx
  const root = ctx.boxes[sheet.rootId]
  const rootNode = sheet.nodes[sheet.rootId]
  root.badgeSide = 'right'
  ctx.childDir[root.id] = 'stalk'
  const kids = visibleKids(rootNode)
  const gap = 40 * ctx.gapScale
  let prevRight = root.w / 2 + 56 * ctx.gapScale
  const trackEnd: Record<'up' | 'down', number> = { up: -Infinity, down: -Infinity }
  let lastRight = root.w / 2
  kids.forEach((k, i) => {
    const side: 'up' | 'down' = i % 2 === 0 ? 'up' : 'down'
    const b = ctx.boxes[k]
    const node = sheet.nodes[k]
    ctx.childDir[k] = side
    b.badgeSide = side
    const evKids = visibleKids(node)
    const blocks = evKids.map((c) => blockFor(c, 'right', ctx))
    const indent = 34
    const left = Math.max(prevRight, trackEnd[side] + gap - indent)
    b.x = left + b.w / 2
    b.y = 0
    let cur = side === 'up' ? -b.h / 2 - 26 * ctx.gapScale : b.h / 2 + 26 * ctx.gapScale
    let blockRight = left + b.w
    const vg = 12 * ctx.gapScale
    blocks.forEach((cb, j) => {
      const cx = left + indent - cb.x0
      let cy: number
      if (side === 'up') {
        cy = cur - cb.y1
        cur = cy + cb.y0 - vg
      } else {
        cy = cur - cb.y0
        cur = cy + cb.y1 + vg
      }
      place(cb, cx, cy, ctx)
      blockRight = Math.max(blockRight, cx + cb.x1)
      const c = ctx.boxes[evKids[j]]
      const sx = left + 14
      const sy = side === 'up' ? b.y - b.h / 2 : b.y + b.h / 2
      const [ex, ey] = attachIn(c, 'right')
      const connector = node.style?.connector ?? ctx.connector
      ctx.edges.push({
        id: `e:${k}:${evKids[j]}`,
        source: k,
        target: evKids[j],
        path: stalkPath(sx, sy, ex, ey, connector === 'curve' ? 'elbow' : connector),
        color: c.branchColor,
        width: edgeWidth(ctx, node, 1),
        kind: 'branch',
      })
      genericEdges(evKids[j], ctx)
    })
    trackEnd[side] = blockRight
    prevRight = left + b.w + gap
    lastRight = Math.max(lastRight, left + b.w, blockRight)
  })
  const end = lastRight + 70
  const w = edgeWidth(ctx, rootNode, 0) + 1
  const color = ctx.theme.summaryColor
  ctx.edges.push({
    id: `spine:${root.id}`,
    source: root.id,
    target: kids[kids.length - 1] ?? root.id,
    path: `M${f(root.w / 2)},0 H${f(end)}`,
    color,
    width: w,
    kind: 'spine',
    arrow: { x: end + 4, y: 0, angle: 0 },
  })
  ctx.extents.x1 = Math.max(ctx.extents.x1, end + 16)
}

function layoutFishbone(ctx: Ctx) {
  const { sheet } = ctx
  const root = ctx.boxes[sheet.rootId]
  const rootNode = sheet.nodes[sheet.rootId]
  root.badgeSide = 'left'
  ctx.childDir[root.id] = 'bone'
  const kids = visibleKids(rootNode)
  const tan = Math.tan((60 * Math.PI) / 180)
  const gap = 36 * ctx.gapScale
  const regionLeft: Record<'up' | 'down', number> = { up: Infinity, down: Infinity }
  let lastSx = -root.w / 2 - 60 * ctx.gapScale + 80
  let minLeft = -root.w / 2
  kids.forEach((k, i) => {
    const side: 'up' | 'down' = i % 2 === 0 ? 'up' : 'down'
    const sgn = side === 'up' ? -1 : 1
    const b = ctx.boxes[k]
    const node = sheet.nodes[k]
    ctx.childDir[k] = 'bone'
    b.badgeSide = side === 'up' ? 'down' : 'up'
    const subKids = visibleKids(node)
    const blocks = subKids.map((c) => blockFor(c, 'left', ctx))
    // relative geometry with the bone starting at x = 0
    let d = 30 * ctx.gapScale
    const vg = 12 * ctx.gapScale
    const rel: { cx: number; cy: number; attach: number; blk: Block }[] = []
    for (const cb of blocks) {
      const h = cb.y1 - cb.y0
      const cy = side === 'up' ? -d - cb.y1 : d - cb.y0
      const bx = -Math.abs(cy) / tan
      const cx = bx - 16 - cb.x1
      rel.push({ cx, cy, attach: bx, blk: cb })
      d += h + vg
    }
    const D = d + 6
    const tx = -D / tan
    const ty = sgn * (D + b.h / 2)
    let relLeft = tx - b.w / 2
    let relRight = Math.max(0, tx + b.w / 2)
    for (const r of rel) relLeft = Math.min(relLeft, r.cx + r.blk.x0)
    const sx = Math.min(lastSx - 80 * ctx.gapScale, regionLeft[side] - gap - relRight, -root.w / 2 - 40 * ctx.gapScale - relRight)
    regionLeft[side] = sx + relLeft
    lastSx = sx
    minLeft = Math.min(minLeft, sx + relLeft)
    b.x = sx + tx
    b.y = ty
    const connector = node.style?.connector ?? ctx.connector
    ctx.edges.push({
      id: `e:${root.id}:${k}`,
      source: root.id,
      target: k,
      path: `M${f(sx)},0 L${f(sx + tx)},${f(sgn * D)}`,
      color: b.branchColor,
      width: edgeWidth(ctx, rootNode, 0),
      kind: 'branch',
    })
    rel.forEach((r, j) => {
      place(r.blk, sx + r.cx, r.cy, ctx)
      const c = ctx.boxes[subKids[j]]
      const [ex, ey] = attachIn(c, 'left')
      ctx.edges.push({
        id: `e:${k}:${subKids[j]}`,
        source: k,
        target: subKids[j],
        path: connector === 'curve' ? hPath(sx + r.attach, r.cy, ex, ey, 'curve') : `M${f(sx + r.attach)},${f(r.cy)} L${f(ex)},${f(ey)}`,
        color: c.branchColor,
        width: edgeWidth(ctx, node, 1),
        kind: 'branch',
      })
      genericEdges(subKids[j], ctx)
    })
  })
  const tail = minLeft - 30
  ctx.edges.push({
    id: `spine:${root.id}`,
    source: root.id,
    target: kids[0] ?? root.id,
    path: `M${f(-root.w / 2)},0 H${f(tail)}`,
    color: ctx.theme.summaryColor,
    width: edgeWidth(ctx, rootNode, 0) + 1.5,
    kind: 'spine',
  })
  ctx.extents.x0 = Math.min(ctx.extents.x0, tail - 10)
}

// ---------- summaries & relationships ----------
function bracePath(dir: Dir, a: number, b: number, base: number) {
  const m = (a + b) / 2
  const r = Math.min(8, (b - a) / 4)
  const k = 9
  if (dir === 'right' || dir === 'left') {
    const s = dir === 'right' ? 1 : -1
    const x = base
    return `M${f(x)},${f(a)} Q${f(x + s * k)},${f(a)} ${f(x + s * k)},${f(a + r)} V${f(m - r)} Q${f(x + s * k)},${f(m)} ${f(x + s * 2 * k)},${f(m)} Q${f(x + s * k)},${f(m)} ${f(x + s * k)},${f(m + r)} V${f(b - r)} Q${f(x + s * k)},${f(b)} ${f(x)},${f(b)}`
  }
  const s = dir === 'down' ? 1 : -1
  const y = base
  return `M${f(a)},${f(y)} Q${f(a)},${f(y + s * k)} ${f(a + r)},${f(y + s * k)} H${f(m - r)} Q${f(m)},${f(y + s * k)} ${f(m)},${f(y + s * 2 * k)} Q${f(m)},${f(y + s * k)} ${f(m + r)},${f(y + s * k)} H${f(b - r)} Q${f(b)},${f(y + s * k)} ${f(b)},${f(y)}`
}

function subtreeBoxes(ctx: Ctx, id: string, out: Box[]) {
  const b = ctx.boxes[id]
  if (!b || b.x === undefined) return
  out.push(b)
  for (const k of visibleKids(ctx.sheet.nodes[id])) subtreeBoxes(ctx, k, out)
}

function cubicPoint(p0: number[], p1: number[], p2: number[], p3: number[], t: number) {
  const u = 1 - t
  return [0, 1].map((i) => u * u * u * p0[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t * t * t * p3[i])
}

function clipToBox(b: Box, toward: number[]): number[] {
  const dx = toward[0] - b.x
  const dy = toward[1] - b.y
  if (!dx && !dy) return [b.x, b.y]
  const t = Math.min(dx ? b.w / 2 / Math.abs(dx) : Infinity, dy ? b.h / 2 / Math.abs(dy) : Infinity)
  return [b.x + dx * Math.min(t, 1), b.y + dy * Math.min(t, 1)]
}

// ---------- entry ----------
export interface LayoutOptions {
  draft?: { id: string; text: string; kind: 'node' | 'summary' | 'rel' } | null
  /** Live width while the user drags a topic's resize handle. */
  resize?: { id: string; width: number } | null
  /** Live curve while the user drags a relationship or one of its handles (offsets as in Relationship). */
  relBend?: { id: string; c1: { x: number; y: number }; c2: { x: number; y: number } } | null
}

/** Moves every coordinate of an absolute SVG path (M, L, C, Q, H, V commands). */
export function translatePath(d: string, dx: number, dy: number) {
  return d.replace(/([MLCQHV])([^MLCQHV]*)/g, (_m, cmd: string, args: string) => {
    const nums = args.trim().split(/[\s,]+/).filter(Boolean).map(Number)
    if (cmd === 'H') return `H${nums.map((n) => f(n + dx)).join(' ')} `
    if (cmd === 'V') return `V${nums.map((n) => f(n + dy)).join(' ')} `
    const pairs: string[] = []
    for (let i = 0; i < nums.length; i += 2) pairs.push(`${f(nums[i] + dx)},${f(nums[i + 1] + dy)}`)
    return `${cmd}${pairs.join(' ')} `
  }).trim()
}

export function computeLayout(sheet: Sheet, opts: LayoutOptions = {}): LayoutResult {
  const s = sheet.settings
  const theme = themeById(s.themeId)
  const canvas = s.background ?? theme.canvas
  const family = FONTS[s.font]?.css ?? FONTS.system.css
  const palette = paletteById(s.paletteId).colors
  const ctx: Ctx = {
    sheet,
    structure: s.structure,
    theme,
    boxes: {},
    childDir: {},
    stack: {},
    side: {},
    edges: [],
    extents: { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity },
    gapScale: s.compact ? 0.6 : 1,
    connector: s.connector,
    lineWidth: s.lineWidth,
  }

  const fullCount = (id: string): number => sheet.nodes[id].children.reduce((a, c) => a + 1 + fullCount(c), 0)
  const order: string[] = []
  const totalExt = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }

  // The main central topic sits at the origin; extra central topics sit where the user put them.
  const roots = [{ id: sheet.rootId, x: 0, y: 0 }, ...(sheet.floating ?? []).filter((f) => sheet.nodes[f.id] && !sheet.nodes[f.id].parentId)]
  for (const r of roots) {
    const treeSheet: Sheet = { ...sheet, rootId: r.id }
    ctx.sheet = treeSheet
    ctx.extents = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
    const edgeStart = ctx.edges.length
    const ids: string[] = []

    // d3-hierarchy over the visible tree gives depth, ordering and subtree sizes
    const h: HierarchyNode<NodeItem> = hierarchy(sheet.nodes[r.id], (n) => visibleKids(n).map((c) => sheet.nodes[c]).filter(Boolean))
    h.eachBefore((d) => {
      const node = d.data
      let branch: string
      if (d.depth === 0) branch = theme.accent
      else if (d.depth === 1) {
        const idx = d.parent!.children!.indexOf(d)
        branch = s.rainbow ? palette[idx % palette.length] : theme.accent
      } else branch = ctx.boxes[d.parent!.data.id].branchColor
      if (node.style?.branchColor) branch = node.style.branchColor
      const draft = opts.draft && opts.draft.kind === 'node' && opts.draft.id === node.id ? opts.draft.text : undefined
      const width = opts.resize && opts.resize.id === node.id ? opts.resize.width : undefined
      const checkInfo = {
        check: isCheckItem(sheet.nodes, node.id) ? isDone(sheet.nodes, node.id) : undefined,
        progress: progressOf(sheet.nodes, node.id) ?? undefined,
      }
      ctx.boxes[node.id] = makeBox(node, d.depth, branch, theme, canvas, family, draft, node.collapsed ? fullCount(node.id) : 0, width, checkInfo)
      order.push(node.id)
      ids.push(node.id)
    })

    switch (s.structure) {
      case 'mindmap':
        layoutMindmap(ctx, s.balanced)
        break
      case 'logic-right':
        layoutDirectional(ctx, 'right')
        break
      case 'logic-left':
        layoutDirectional(ctx, 'left')
        break
      case 'tree':
        layoutDirectional(ctx, 'down')
        break
      case 'timeline':
        layoutTimeline(ctx)
        break
      case 'fishbone':
        layoutFishbone(ctx)
        break
    }

    if (r.x || r.y) {
      for (const id of ids) {
        ctx.boxes[id].x += r.x
        ctx.boxes[id].y += r.y
      }
      for (let i = edgeStart; i < ctx.edges.length; i++) {
        const e = ctx.edges[i]
        e.path = translatePath(e.path, r.x, r.y)
        if (e.arrow) e.arrow = { ...e.arrow, x: e.arrow.x + r.x, y: e.arrow.y + r.y }
      }
    }
    const ex = ctx.extents
    if (Number.isFinite(ex.x0)) totalExt.x0 = Math.min(totalExt.x0, ex.x0 + r.x)
    if (Number.isFinite(ex.x1)) totalExt.x1 = Math.max(totalExt.x1, ex.x1 + r.x)
  }
  ctx.sheet = sheet
  ctx.extents = totalExt

  // summaries
  const summaries: Box[] = []
  for (const sm of sheet.summaries) {
    const parent = sheet.nodes[sm.parentId]
    if (!parent || parent.collapsed || !ctx.boxes[sm.parentId]) continue
    const kids = parent.children
    let i0 = kids.indexOf(sm.fromId)
    let i1 = kids.indexOf(sm.toId)
    if (i0 < 0 || i1 < 0) continue
    if (i0 > i1) [i0, i1] = [i1, i0]
    const members: Box[] = []
    kids.slice(i0, i1 + 1).forEach((k) => subtreeBoxes(ctx, k, members))
    if (!members.length) continue
    let dir: Dir
    const cd = ctx.childDir[sm.parentId]
    if (cd === 'mixed') dir = ctx.side[sm.fromId] ?? 'right'
    else if (cd === 'stalk' || cd === 'up' || cd === 'down') dir = ctx.stack[sm.parentId] || cd === 'stalk' ? 'right' : (cd as Dir)
    else if (cd === 'bone') dir = 'left'
    else dir = (cd as Dir) ?? 'right'
    if ((cd === 'up' || cd === 'down') && sheet.settings.structure === 'timeline') dir = 'right'
    const x0 = Math.min(...members.map((m) => m.x - m.w / 2))
    const x1 = Math.max(...members.map((m) => m.x + m.w / 2))
    const y0 = Math.min(...members.map((m) => m.y - m.h / 2))
    const y1 = Math.max(...members.map((m) => m.y + m.h / 2))
    const pseudo: NodeItem = { id: sm.id, text: sm.text, parentId: null, children: [] }
    const draft = opts.draft && opts.draft.kind === 'summary' && opts.draft.id === sm.id ? opts.draft.text : undefined
    const box = makeBox(pseudo, 2, theme.summaryColor, theme, canvas, family, draft, 0)
    box.kind = 'summary'
    box.fill = theme.dark ? mix('#FFFFFF', canvas, 0.08) : mix('#000000', canvas, 0.04)
    box.border = theme.summaryColor
    box.borderWidth = 1.2
    box.shape = 'rounded'
    box.textColor = theme.dark ? '#F1F1F3' : '#2A2F3A'
    let path = ''
    if (dir === 'right' || dir === 'left') {
      const base = dir === 'right' ? x1 + 10 : x0 - 10
      path = bracePath(dir, y0, y1, base)
      box.x = dir === 'right' ? base + 28 + box.w / 2 : base - 28 - box.w / 2
      box.y = (y0 + y1) / 2
    } else {
      const base = dir === 'down' ? y1 + 10 : y0 - 10
      path = bracePath(dir, x0, x1, base)
      box.x = (x0 + x1) / 2
      box.y = dir === 'down' ? base + 28 + box.h / 2 : base - 28 - box.h / 2
    }
    summaries.push(box)
    ctx.edges.push({ id: `sum:${sm.id}`, source: sm.parentId, target: sm.id, path, color: theme.summaryColor, width: 1.6, kind: 'summary' })
  }

  // relationships
  for (const r of sheet.relationships) {
    const a = ctx.boxes[r.from]
    const b = ctx.boxes[r.to]
    if (!a || !b) continue
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len = Math.hypot(dx, dy) || 1
    const nx = -dy / len
    const ny = dx / len
    const bend = Math.min(160, len * 0.3)
    const live = opts.relBend?.id === r.id ? opts.relBend : null
    const o1 = live?.c1 ?? r.c1
    const o2 = live?.c2 ?? r.c2
    // shaped by hand (offsets follow their topics) or the automatic gentle arc
    const c1: [number, number] = o1 ? [a.x + o1.x, a.y + o1.y] : [a.x + dx * 0.25 + nx * bend, a.y + dy * 0.25 + ny * bend]
    const c2: [number, number] = o2 ? [b.x + o2.x, b.y + o2.y] : [a.x + dx * 0.75 + nx * bend, a.y + dy * 0.75 + ny * bend]
    const p0 = clipToBox(a, c1)
    const p3 = clipToBox(b, c2)
    const end = [p3[0] - Math.cos(Math.atan2(p3[1] - c2[1], p3[0] - c2[0])) * 6, p3[1] - Math.sin(Math.atan2(p3[1] - c2[1], p3[0] - c2[0])) * 6]
    const mid = cubicPoint(p0, c1, c2, p3, 0.5)
    const angle = Math.atan2(p3[1] - c2[1], p3[0] - c2[0])
    const color = sheet.settings.relFollowTopic ? a.branchColor : theme.relColor
    const draft = opts.draft && opts.draft.kind === 'rel' && opts.draft.id === r.id ? opts.draft.text : undefined
    ctx.edges.push({
      id: `rel:${r.id}`,
      relId: r.id,
      source: r.from,
      target: r.to,
      path: `M${f(p0[0])},${f(p0[1])} C${f(c1[0])},${f(c1[1])} ${f(c2[0])},${f(c2[1])} ${f(end[0])},${f(end[1])}`,
      color,
      width: 1.6,
      kind: 'relationship',
      dashed: true,
      arrow: { x: p3[0], y: p3[1], angle: (angle * 180) / Math.PI },
      label: { x: mid[0], y: mid[1], text: draft ?? r.label ?? '' },
      ctrl: { p0: [p0[0], p0[1]], c1, c2, p3: [p3[0], p3[1]] },
    })
  }

  // bounds
  const e = ctx.extents
  for (const b of [...order.map((id) => ctx.boxes[id]), ...summaries]) {
    e.x0 = Math.min(e.x0, b.x - b.w / 2)
    e.x1 = Math.max(e.x1, b.x + b.w / 2)
    e.y0 = Math.min(e.y0, b.y - b.h / 2)
    e.y1 = Math.max(e.y1, b.y + b.h / 2)
  }
  for (const ed of ctx.edges.filter((x) => x.kind === 'relationship')) {
    const nums = ed.path.match(/-?\d+(\.\d+)?/g)!.map(Number)
    for (let i = 0; i < nums.length; i += 2) {
      e.x0 = Math.min(e.x0, nums[i])
      e.x1 = Math.max(e.x1, nums[i])
      e.y0 = Math.min(e.y0, nums[i + 1])
      e.y1 = Math.max(e.y1, nums[i + 1])
    }
  }

  return { boxes: ctx.boxes, order, summaries, edges: ctx.edges, bounds: { ...e }, theme, canvas }
}
