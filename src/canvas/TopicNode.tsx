import { memo, useLayoutEffect, useRef } from 'react'
import { Handle, Position, useReactFlow, type NodeProps } from '@xyflow/react'
import { GitBranchPlus, ListPlus, Spline, Braces, Smile, Trash2, Plus } from 'lucide-react'
import type { Box, Dir } from '../layout/engine'
import { useStore } from '../store/store'
import { MarkerIcon, StickerArt } from '../markers/markers'
import { readableOn } from '../model/themes'

export interface TopicData extends Record<string, unknown> {
  box: Box
  isRoot: boolean
  isMainRoot: boolean
  ghost: boolean
  selected: boolean
  single: boolean
  editing: boolean
  draft: string
  drop: 'into' | 'before' | 'after' | null
  relMode: boolean
  selectionColor: string
  dark: boolean
}

const hiddenHandle = { opacity: 0, width: 1, height: 1, minWidth: 0, minHeight: 0, border: 0, pointerEvents: 'none' as const }

function badgeStyle(side: Dir, w: number, h: number, size: number, offset: number): React.CSSProperties {
  switch (side) {
    case 'right':
      return { left: w + offset, top: h / 2 - size / 2 }
    case 'left':
      return { left: -offset - size, top: h / 2 - size / 2 }
    case 'down':
      return { left: w / 2 - size / 2, top: h + offset }
    case 'up':
      return { left: w / 2 - size / 2, top: -offset - size }
  }
}

function ShapeBackground({ box, selected, selColor }: { box: Box; selected: boolean; selColor: string }) {
  const { w, h, shape, fill, border, borderWidth } = box
  if (shape === 'diamond') {
    return (
      <svg width={w} height={h} className="absolute inset-0 overflow-visible" aria-hidden>
        {selected && (
          <polygon
            points={`${w / 2},-5 ${w + 7},${h / 2} ${w / 2},${h + 5} -7,${h / 2}`}
            fill="none"
            stroke={selColor}
            strokeWidth={2}
          />
        )}
        <polygon
          points={`${w / 2},1 ${w - 1},${h / 2} ${w / 2},${h - 1} 1,${h / 2}`}
          fill={fill}
          stroke={border === 'transparent' ? 'none' : border}
          strokeWidth={borderWidth}
          strokeLinejoin="round"
        />
      </svg>
    )
  }
  const radius = shape === 'pill' ? h / 2 : shape === 'rect' ? 3 : shape === 'underline' ? 0 : Math.min(8, h / 4)
  const style: React.CSSProperties =
    shape === 'underline'
      ? { borderBottom: `${borderWidth}px solid ${border}` }
      : {
          background: fill,
          border: borderWidth ? `${borderWidth}px solid ${border}` : undefined,
          borderRadius: radius,
        }
  return (
    <>
      {selected && (
        <div
          className="absolute pointer-events-none"
          style={{ inset: -4, border: `2px solid ${selColor}`, borderRadius: radius + 4 }}
        />
      )}
      <div className="absolute inset-0" style={style} />
    </>
  )
}

function Editor({ box, draft }: { box: Box; draft: string }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const setDraft = useStore((s) => s.setDraft)
  const commitEdit = useStore((s) => s.commitEdit)
  const cancelEdit = useStore((s) => s.cancelEdit)
  const addChild = useStore((s) => s.addChild)
  const original = useStore((s) => s.editing?.original)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.focus({ preventScroll: true })
    if (draft === original) el.select()
    else el.setSelectionRange(draft.length, draft.length)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <textarea
      ref={ref}
      className="nodrag nopan nowheel absolute resize-none bg-transparent outline-none overflow-hidden"
      spellCheck={useStore.getState().prefs.spellcheck}
      value={draft}
      style={{
        left: 0,
        top: 0,
        width: '100%',
        height: '100%',
        padding: 0,
        color: box.textColor,
        font: `${box.italic ? 'italic ' : ''}${box.fontWeight} ${box.fontSize}px/${box.lineHeight}px ${box.fontFamily}`,
        textAlign: box.align,
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
        caretColor: box.textColor,
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => commitEdit()}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault()
          commitEdit()
        } else if (e.key === 'Escape') {
          e.preventDefault()
          cancelEdit()
        } else if (e.key === 'Tab') {
          e.preventDefault()
          commitEdit()
          addChild(box.id)
        }
      }}
      onMouseDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    />
  )
}

function ActionBar({ id, isRoot, isMainRoot }: { id: string; isRoot: boolean; isMainRoot: boolean }) {
  const s = useStore.getState
  const btn = 'flex h-7 w-7 items-center justify-center rounded-md text-ui-muted hover:bg-ui-hover hover:text-ui-text'
  return (
    <div
      className="nodrag nopan absolute left-1/2 -translate-x-1/2 flex items-center gap-0.5 rounded-lg border border-ui-border bg-ui-elevated px-1 py-0.5 shadow-lg"
      style={{ top: -46 }}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <button className={btn} title="Add subtopic (Tab)" onClick={() => s().addChild(id)}>
        <GitBranchPlus size={15} />
      </button>
      {!isRoot && (
        <button className={btn} title="Add topic after (Enter)" onClick={() => s().addSibling(id)}>
          <ListPlus size={15} />
        </button>
      )}
      <button className={btn} title="Relationship" onClick={() => s().startRelationship()}>
        <Spline size={15} />
      </button>
      {!isRoot && (
        <button className={btn} title="Summary" onClick={() => s().addSummary()}>
          <Braces size={15} />
        </button>
      )}
      <button
        className={btn}
        title="Markers & stickers"
        onClick={() => s().setUI({ panel: 'markers', inspectorOpen: true })}
      >
        <Smile size={15} />
      </button>
      {!isMainRoot && (
        <>
          <span className="mx-0.5 h-4 w-px bg-ui-border" />
          <button className={btn} title="Delete (Delete)" onClick={() => s().deleteNodes([id])}>
            <Trash2 size={15} />
          </button>
        </>
      )}
    </div>
  )
}

/** Drag the right edge of a selected topic to set its width; double-click to fit to text again. */
function ResizeHandle({ box }: { box: Box }) {
  const rf = useReactFlow()
  return (
    <div
      className="nodrag nopan absolute z-10 flex items-center justify-center"
      style={{ right: -6, top: box.h / 2 - 11, width: 12, height: 22, cursor: 'ew-resize' }}
      title="Drag to resize · double-click to fit text"
      data-testid="resize-handle"
      onPointerDown={(e) => {
        e.stopPropagation()
        e.preventDefault()
        const startX = e.clientX
        const startW = box.w
        const zoom = rf.getZoom()
        const st = useStore.getState
        const move = (ev: PointerEvent) => {
          const width = Math.round(Math.min(900, Math.max(60, startW + (ev.clientX - startX) / zoom)))
          st().setUI({ resizing: { id: box.id, width } })
        }
        const up = () => {
          window.removeEventListener('pointermove', move)
          window.removeEventListener('pointerup', up)
          const r = st().resizing
          st().setUI({ resizing: null })
          if (r) st().updateStyle([box.id], { width: r.width })
        }
        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', up)
      }}
      onDoubleClick={(e) => {
        e.stopPropagation()
        useStore.getState().updateStyle([box.id], { width: undefined })
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <span className="block h-[18px] w-[5px] rounded-full border border-black/20 bg-white shadow-sm" />
    </div>
  )
}

/** What follows the pointer while a topic is being dragged. */
export function NodePreview({ box, hiddenCount }: { box: Box; hiddenCount: number }) {
  const markersW = box.markers.length ? box.markers.length * 22 + 2 : 0
  return (
    <div className="relative" style={{ width: box.w, height: box.h, filter: 'drop-shadow(0 8px 18px rgba(0,0,0,.22))' }}>
      <ShapeBackground box={box} selected={false} selColor="" />
      <div className="absolute inset-0 flex flex-col items-center justify-center" style={{ color: box.textColor }}>
        {box.sticker && (
          <div style={{ height: 46, display: 'flex', alignItems: 'flex-start' }}>
            <StickerArt id={box.sticker} size={40} />
          </div>
        )}
        <div className="flex items-center" style={{ width: box.w - box.padX * 2 - 2 }}>
          {box.markers.length > 0 && (
            <div className="flex shrink-0 items-center gap-1" style={{ width: markersW }}>
              {box.markers.map((m) => (
                <MarkerIcon key={m} id={m} />
              ))}
            </div>
          )}
          <div
            style={{
              width: box.w - box.padX * 2 - 2 - markersW,
              font: `${box.italic ? 'italic ' : ''}${box.fontWeight} ${box.fontSize}px/${box.lineHeight}px ${box.fontFamily}`,
              textAlign: box.align,
            }}
          >
            {box.lines.map((l, i) => (
              <div key={i} style={{ whiteSpace: 'pre', height: box.lineHeight }}>
                {l || ' '}
              </div>
            ))}
          </div>
        </div>
      </div>
      {hiddenCount > 0 && (
        <span
          className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-semibold"
          style={{ background: box.branchColor, color: readableOn(box.branchColor) }}
        >
          +{hiddenCount}
        </span>
      )}
    </div>
  )
}

function TopicNodeImpl({ data }: NodeProps) {
  const showAdd = useStore((st) => st.prefs.addButtons)
  const showBar = useStore((st) => st.prefs.floatingToolbar)
  const d = data as TopicData
  const { box, selected, editing, isRoot, drop, selectionColor } = d
  const toggleCollapse = useStore((s) => s.toggleCollapse)
  const addChild = useStore((s) => s.addChild)
  const addSibling = useStore((s) => s.addSibling)
  const stickerH = box.sticker ? 46 : 0
  const markersW = box.markers.length ? box.markers.length * 22 + 2 : 0
  const textW = box.w - box.padX * 2 - 2 - markersW

  const side = box.badgeSide
  const sibSide: Dir = side === 'down' || side === 'up' ? 'right' : 'down'

  return (
    <div
      className={`group relative ${d.relMode ? 'cursor-crosshair' : 'cursor-default'}`}
      style={{ width: box.w, height: box.h, opacity: d.ghost ? 0.3 : 1, transition: 'opacity 120ms' }}
    >
      <Handle type="target" position={Position.Left} style={hiddenHandle} isConnectable={false} />
      <Handle type="source" position={Position.Right} style={hiddenHandle} isConnectable={false} />
      <ShapeBackground box={box} selected={selected && !editing} selColor={selectionColor} />
      {editing && (
        <div
          className="absolute pointer-events-none"
          style={{ inset: -4, border: `2px solid ${selectionColor}`, borderRadius: 8 }}
        />
      )}
      {drop === 'into' && (
        <div
          className="absolute pointer-events-none rounded-lg"
          style={{ inset: -6, border: `2px dashed ${selectionColor}`, background: `${selectionColor}22` }}
        />
      )}
      {(drop === 'before' || drop === 'after') && (
        <div
          className="absolute pointer-events-none rounded-full"
          style={{ left: 0, right: 0, height: 4, background: selectionColor, top: drop === 'before' ? -9 : box.h + 5 }}
        />
      )}
      <div
        className="absolute inset-0 flex flex-col items-center justify-center"
        style={{ color: box.textColor }}
      >
        {box.sticker && (
          <div style={{ height: stickerH, display: 'flex', alignItems: 'flex-start' }}>
            <StickerArt id={box.sticker} size={40} />
          </div>
        )}
        <div className="flex items-center" style={{ width: box.w - box.padX * 2 - 2 }}>
          {box.markers.length > 0 && (
            <div className="flex shrink-0 items-center gap-1" style={{ width: markersW }}>
              {box.markers.map((m) => (
                <MarkerIcon key={m} id={m} />
              ))}
            </div>
          )}
          <div
            className="relative"
            style={{
              width: textW,
              height: box.lines.length * box.lineHeight,
              font: `${box.italic ? 'italic ' : ''}${box.fontWeight} ${box.fontSize}px/${box.lineHeight}px ${box.fontFamily}`,
              textAlign: box.align,
              textDecoration: [box.strike && 'line-through', box.underline && 'underline'].filter(Boolean).join(' ') || undefined,
            }}
          >
            {editing ? (
              <Editor box={box} draft={d.draft} />
            ) : (
              box.lines.map((l, i) => (
                <div key={i} style={{ whiteSpace: 'pre', height: box.lineHeight }}>
                  {l || ' '}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* collapse / expand badge */}
      {box.hasChildren && !isRoot && (
        <button
          className={`nodrag nopan absolute flex items-center justify-center rounded-full text-[10px] font-semibold leading-none transition-opacity ${
            box.collapsed ? 'opacity-100' : selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
          style={{
            ...badgeStyle(side, box.w, box.h, box.collapsed ? 20 : 14, 4),
            minWidth: box.collapsed ? 20 : 14,
            height: box.collapsed ? 20 : 14,
            padding: box.collapsed ? '0 5px' : 0,
            background: box.collapsed ? box.branchColor : d.dark ? '#2A2B30' : '#FFFFFF',
            color: box.collapsed ? readableOn(box.branchColor) : box.branchColor,
            border: `1.5px solid ${box.branchColor}`,
          }}
          title={box.collapsed ? `Expand (${box.descendantCount} hidden)` : 'Collapse'}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            toggleCollapse(box.id)
          }}
        >
          {box.collapsed ? `+${box.descendantCount}` : '−'}
        </button>
      )}

      {/* quick-add buttons */}
      {d.single && !editing && (
        <>
          {showAdd && (
          <button
            className="nodrag nopan absolute flex h-[18px] w-[18px] items-center justify-center rounded-full bg-[#2F80ED] text-white shadow hover:scale-110"
            style={badgeStyle(side, box.w, box.h, 18, box.hasChildren && !isRoot ? 24 : 10)}
            title="Add subtopic (Tab)"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation()
              addChild(box.id)
            }}
          >
            <Plus size={12} strokeWidth={3} />
          </button>
          )}
          {showAdd && !isRoot && (
            <button
              className="nodrag nopan absolute flex h-[18px] w-[18px] items-center justify-center rounded-full bg-[#2F80ED] text-white shadow hover:scale-110"
              style={badgeStyle(sibSide, box.w, box.h, 18, 10)}
              title="Add topic after (Enter)"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation()
                addSibling(box.id)
              }}
            >
              <Plus size={12} strokeWidth={3} />
            </button>
          )}
          {showBar && <ActionBar id={box.id} isRoot={isRoot} isMainRoot={d.isMainRoot} />}
          <ResizeHandle box={box} />
        </>
      )}
    </div>
  )
}

export const TopicNode = memo(TopicNodeImpl)

export interface SummaryData extends Record<string, unknown> {
  box: Box
  selected: boolean
  editing: boolean
  draft: string
  selectionColor: string
}

function SummaryNodeImpl({ data }: NodeProps) {
  const d = data as SummaryData
  const { box } = d
  return (
    <div className="relative" style={{ width: box.w, height: box.h }}>
      <Handle type="target" position={Position.Left} style={hiddenHandle} isConnectable={false} />
      <Handle type="source" position={Position.Right} style={hiddenHandle} isConnectable={false} />
      <ShapeBackground box={box} selected={d.selected && !d.editing} selColor={d.selectionColor} />
      <div className="absolute inset-0 flex items-center justify-center" style={{ color: box.textColor }}>
        <div
          className="relative"
          style={{
            width: box.w - box.padX * 2 - 2,
            height: box.lines.length * box.lineHeight,
            font: `${box.fontWeight} ${box.fontSize}px/${box.lineHeight}px ${box.fontFamily}`,
            textAlign: box.align,
          }}
        >
          {d.editing ? (
            <Editor box={box} draft={d.draft} />
          ) : (
            box.lines.map((l, i) => (
              <div key={i} style={{ whiteSpace: 'pre', height: box.lineHeight }}>
                {l || ' '}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

export const SummaryNode = memo(SummaryNodeImpl)
