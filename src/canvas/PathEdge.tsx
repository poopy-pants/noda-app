import { memo, useLayoutEffect, useRef } from 'react'
import { EdgeLabelRenderer, type EdgeProps } from '@xyflow/react'
import type { EdgeOut } from '../layout/engine'
import { useStore } from '../store/store'

export interface PathEdgeData extends Record<string, unknown> {
  e: EdgeOut
  selected: boolean
  ghost?: boolean
  editing: boolean
  selectionColor: string
  labelBg: string
  labelText: string
}

function LabelEditor({ value }: { value: string }) {
  const ref = useRef<HTMLInputElement>(null)
  const setDraft = useStore((s) => s.setDraft)
  const commitEdit = useStore((s) => s.commitEdit)
  const cancelEdit = useStore((s) => s.cancelEdit)
  useLayoutEffect(() => {
    ref.current?.focus()
    ref.current?.select()
  }, [])
  return (
    <input
      ref={ref}
      className="nodrag nopan w-36 rounded border border-ui-border bg-ui-panel px-1.5 py-0.5 text-center text-xs text-ui-text outline-none"
      value={value}
      placeholder="Label"
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => commitEdit()}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Enter') commitEdit()
        if (e.key === 'Escape') cancelEdit()
      }}
    />
  )
}

function PathEdgeImpl({ data }: EdgeProps) {
  const d = data as PathEdgeData
  const { e } = d
  const color = d.selected ? d.selectionColor : e.color
  return (
    <g style={{ opacity: d.ghost ? 0.3 : 1, transition: 'opacity 120ms' }}>
      {e.kind === 'relationship' && (
        <path
          d={e.path}
          fill="none"
          stroke="transparent"
          strokeWidth={16}
          className="react-flow__edge-interaction"
          data-relid={e.relId}
          style={{ cursor: d.selected ? 'move' : 'pointer' }}
        />
      )}
      {d.selected && <path d={e.path} fill="none" stroke={d.selectionColor} strokeOpacity={0.25} strokeWidth={e.width + 6} />}
      <path
        d={e.path}
        fill={e.fill ?? 'none'}
        fillOpacity={e.fill ? 0.07 : undefined}
        stroke={color}
        strokeWidth={e.width}
        strokeDasharray={e.dashed ? '6 5' : undefined}
        strokeLinecap="round"
        strokeLinejoin="round"
        data-relid={e.relId}
        style={{ pointerEvents: e.kind === 'relationship' ? 'stroke' : 'none', cursor: d.selected ? 'move' : 'pointer' }}
      />
      {e.arrow && (
        <path
          d={e.kind === 'spine' ? 'M2,0 L-12,-7 L-12,7 Z' : 'M1,0 L-10,-5.5 L-10,5.5 Z'}
          transform={`translate(${e.arrow.x},${e.arrow.y}) rotate(${e.arrow.angle})`}
          fill={color}
          style={{ pointerEvents: 'none' }}
        />
      )}
      {e.kind === 'relationship' && e.label && (e.label.text || d.selected || d.editing) && (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan absolute"
            data-relid={d.editing ? undefined : e.relId}
            style={{
              transform: `translate(-50%, -50%) translate(${e.label.x}px, ${e.label.y}px)`,
              pointerEvents: 'all',
              cursor: d.editing ? undefined : d.selected ? 'move' : 'pointer',
            }}
            onDoubleClick={(ev) => {
              ev.stopPropagation()
              useStore.getState().selectExtra({ kind: 'rel', id: e.relId! })
              useStore.getState().startEdit(e.relId!, 'rel')
            }}
            onClick={(ev) => {
              ev.stopPropagation()
              useStore.getState().selectExtra({ kind: 'rel', id: e.relId! })
            }}
          >
            {d.editing ? (
              <LabelEditor value={e.label.text} />
            ) : (
              <span
                className="block rounded px-1.5 py-0.5 text-xs"
                style={{ background: d.labelBg, color: e.label.text ? d.labelText : `${d.labelText}88`, border: `1px solid ${color}55` }}
              >
                {e.label.text || 'Double-click to label'}
              </span>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </g>
  )
}

export const PathEdge = memo(PathEdgeImpl)
