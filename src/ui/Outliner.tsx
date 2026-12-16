import { ChevronRight, X } from 'lucide-react'
import { useStore, activeSheet } from '../store/store'
import { getCurrentLayout } from '../layout/current'

export function Outliner() {
  const open = useStore((s) => s.outlineOpen)
  const sheet = useStore((s) => activeSheet(s.file))
  const selectedIds = useStore((s) => s.selectedIds)
  if (!open) return null
  const st = useStore.getState
  const rows: { id: string; depth: number }[] = []
  const walk = (id: string, depth: number) => {
    rows.push({ id, depth })
    const n = sheet.nodes[id]
    if (!n.collapsed) n.children.forEach((c) => walk(c, depth + 1))
  }
  walk(sheet.rootId, 0)
  for (const f of sheet.floating ?? []) if (sheet.nodes[f.id]) walk(f.id, 0)
  return (
    <div className="pop-in absolute bottom-16 left-3 top-14 z-20 flex w-[280px] flex-col rounded-xl border border-ui-border bg-ui-panel/97 shadow-ui backdrop-blur">
      <div className="flex items-center justify-between border-b border-ui-border px-3 py-2">
        <span className="text-[13px] font-semibold">Outline</span>
        <button className="flex h-6 w-6 items-center justify-center rounded text-ui-muted hover:bg-ui-hover" onClick={() => st().setUI({ outlineOpen: false })}>
          <X size={13} />
        </button>
      </div>
      <div className="scroll-thin flex-1 overflow-y-auto py-1">
        {rows.map(({ id, depth }) => {
          const n = sheet.nodes[id]
          const color = getCurrentLayout()?.boxes[id]?.branchColor
          return (
            <div
              key={id}
              className={`flex items-center gap-1 py-[3px] pr-2 text-[13px] ${selectedIds.includes(id) ? 'bg-accent/15 text-ui-text' : 'text-ui-muted hover:bg-ui-hover'}`}
              style={{ paddingLeft: 8 + depth * 14 }}
              onClick={() => st().select([id])}
              onDoubleClick={() => {
                st().select([id])
                st().startEdit(id)
              }}
            >
              {n.children.length ? (
                <button
                  className="flex h-4 w-4 items-center justify-center"
                  onClick={(e) => {
                    e.stopPropagation()
                    if (n.parentId) st().toggleCollapse(id)
                  }}
                >
                  <ChevronRight size={12} className={n.collapsed ? '' : 'rotate-90'} />
                </button>
              ) : (
                <span className="flex h-4 w-4 items-center justify-center">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
                </span>
              )}
              <span className={`truncate ${depth === 0 ? 'font-semibold text-ui-text' : depth === 1 ? 'font-medium' : ''}`}>{n.text}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
