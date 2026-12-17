import { memo, useLayoutEffect, useRef } from 'react'
import { Handle, Position, useReactFlow, type NodeProps } from '@xyflow/react'
import { GitBranchPlus, ListPlus, Spline, Braces, Smile, Trash2, Plus, ListChecks } from 'lucide-react'
import { CHECK_W, LABEL_ROW, RING_W, TASK_ROW, cornerRadius, type Box, type Dir } from '../layout/engine'
import { useStore, activeSheet } from '../store/store'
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
  const radius = cornerRadius(box)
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
        title="Checklist (⌘L)"
        data-testid="checklist-btn"
        onClick={() => {
          const n = activeSheet(s().file).nodes[id]
          s().setChecklist([id], !n?.checklist)
        }}
      >
        <ListChecks size={15} />
      </button>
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

/** Tick box for an item of a checklist. */
function CheckBox({ box, interactive }: { box: Box; interactive?: boolean }) {
  const done = !!box.check
  const c = box.textColor
  return (
    <button
      type="button"
      className={`nodrag nopan flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] transition-colors ${interactive ? 'hover:scale-110' : ''}`}
      style={{ border: `1.6px solid ${c}`, background: done ? c : 'transparent', opacity: done ? 1 : 0.7, marginRight: CHECK_W - 16 }}
      title={done ? 'Mark as not done (⌘↩)' : 'Mark as done (⌘↩)'}
      data-testid="check-box"
      tabIndex={-1}
      onMouseDown={(e) => interactive && e.stopPropagation()}
      onDoubleClick={(e) => interactive && e.stopPropagation()}
      onClick={(e) => {
        if (!interactive) return
        e.stopPropagation()
        useStore.getState().toggleDone([box.id])
      }}
    >
      {done && (
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
          <path d="M1.8 5.2 4 7.3 8.3 2.6" fill="none" stroke={readableOn(c)} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  )
}

/** Progress ring for a checklist topic. */
export function ProgressRing({ done, total, color, size = 22 }: { done: number; total: number; color: string; size?: number }) {
  const r = size / 2 - 2.2
  const len = 2 * Math.PI * r
  const f = total ? done / total : 0
  const full = total > 0 && done === total
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0" data-testid="progress-ring" aria-label={`${done} of ${total} done`}>
      <title>{`${done} of ${total} done`}</title>
      <circle cx={size / 2} cy={size / 2} r={r} fill={full ? color : 'none'} stroke={color} strokeOpacity={full ? 1 : 0.25} strokeWidth={2.4} />
      {!full && f > 0 && (
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeDasharray={`${len * f} ${len}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dasharray 300ms ease' }}
        />
      )}
      {full ? (
        <path
          d={`M${size * 0.3} ${size * 0.52} L${size * 0.44} ${size * 0.66} L${size * 0.71} ${size * 0.36}`}
          fill="none"
          stroke={readableOn(color)}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <text x="50%" y="50%" dy="0.35em" textAnchor="middle" fontSize={size * 0.36} fontWeight={700} fill={color} style={{ fontFamily: 'system-ui, sans-serif' }}>
          {total ? Math.round(f * 100) : 0}
        </text>
      )}
    </svg>
  )
}

/** Label chips and the task line, in small rows under the text. */
function Extras({ box }: { box: Box }) {
  if (!box.extraH) return null
  const c = box.textColor
  return (
    <div className="flex flex-col items-center" style={{ width: box.w - box.padX * 2 - 2 }}>
      {box.labels.length > 0 && (
        <div className="flex items-end justify-center gap-1" style={{ height: LABEL_ROW }} data-testid="topic-labels">
          {box.labels.map((l, i) => (
            <span
              key={i}
              className="whitespace-nowrap rounded-full text-center"
              style={{ width: box.labelW[i], height: 18, lineHeight: '18px', fontSize: 11, fontWeight: 500, color: c, background: `color-mix(in srgb, ${c} 12%, transparent)`, fontFamily: box.fontFamily }}
            >
              {l}
            </span>
          ))}
        </div>
      )}
      {(box.taskText || box.taskProgress !== undefined) && (
        <div className="flex items-end justify-center gap-2" style={{ height: TASK_ROW, fontSize: 11, color: c, opacity: 0.8, fontFamily: box.fontFamily }} data-testid="topic-task">
          {box.taskText && <span className="whitespace-nowrap">{box.taskText}</span>}
          {box.taskProgress !== undefined && (
            <span className="flex items-center gap-1 whitespace-nowrap">
              <span className="relative inline-block h-[4px] w-[30px] overflow-hidden rounded-full" style={{ background: `color-mix(in srgb, ${c} 22%, transparent)` }}>
                <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${box.taskProgress}%`, background: c }} />
              </span>
              {box.taskProgress}%
            </span>
          )}
        </div>
      )}
    </div>
  )
}

/** Everything in front of the text: tick box, progress ring, markers. */
function Lead({ box, interactive }: { box: Box; interactive?: boolean }) {
  if (!box.leadW) return null
  return (
    <div className="flex shrink-0 items-center" style={{ width: box.leadW }}>
      {box.check !== undefined && <CheckBox box={box} interactive={interactive} />}
      {box.progress && (
        <span className="flex shrink-0" style={{ marginRight: RING_W - 22 }}>
          <ProgressRing done={box.progress.done} total={box.progress.total} color={box.textColor} />
        </span>
      )}
      {box.markers.length > 0 && (
        <div className="flex shrink-0 items-center gap-1">
          {box.markers.map((m) => (
            <MarkerIcon key={m} id={m} />
          ))}
        </div>
      )}
    </div>
  )
}

/** What follows the pointer while a topic is being dragged. */
export function NodePreview({ box, hiddenCount }: { box: Box; hiddenCount: number }) {
  const markersW = box.leadW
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
          <Lead box={box} />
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
  const markersW = box.leadW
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
          <Lead box={box} interactive />
          <div
            className="relative"
            style={{
              width: textW,
              height: box.lines.length * box.lineHeight,
              font: `${box.italic ? 'italic ' : ''}${box.fontWeight} ${box.fontSize}px/${box.lineHeight}px ${box.fontFamily}`,
              textAlign: box.align,
              textDecoration: [(box.strike || box.check) && 'line-through', box.underline && 'underline'].filter(Boolean).join(' ') || undefined,
              opacity: box.check && !editing && box.fill === 'transparent' ? 0.55 : 1,
              transition: 'opacity 160ms',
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
        <Extras box={box} />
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
