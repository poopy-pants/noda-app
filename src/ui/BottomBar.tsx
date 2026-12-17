import { useState } from 'react'
import { useReactFlow, useViewport } from '@xyflow/react'
import { ChevronDown, Expand, ListTree, Play, Plus, X } from 'lucide-react'
import { useStore, activeSheet } from '../store/store'
import { mod, usePopover } from './controls'

function SheetTabs() {
  const sheets = useStore((s) => s.file.sheets)
  const activeId = useStore((s) => s.file.activeSheetId)
  const st = useStore.getState
  const [renaming, setRenaming] = useState<string | null>(null)
  return (
    <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-ui-border bg-ui-panel/95 p-1 shadow-sm backdrop-blur">
      {sheets.map((s) => (
        <div
          key={s.id}
          className={`group flex h-7 items-center rounded-lg pl-3 pr-1 text-[12.5px] ${s.id === activeId ? 'bg-ui-active font-medium text-ui-text shadow-sm' : 'text-ui-muted hover:bg-ui-hover'}`}
          onClick={() => st().switchSheet(s.id)}
          onDoubleClick={() => setRenaming(s.id)}
        >
          {renaming === s.id ? (
            <input
              autoFocus
              defaultValue={s.title}
              className="w-20 bg-transparent outline-none"
              onBlur={(e) => {
                st().renameSheet(s.id, e.target.value.trim() || s.title)
                setRenaming(null)
              }}
              onKeyDown={(e) => {
                e.stopPropagation()
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                if (e.key === 'Escape') setRenaming(null)
              }}
            />
          ) : (
            <span className="pr-2">{s.title}</span>
          )}
          {sheets.length > 1 && (
            <button
              title="Delete map"
              className="flex h-5 w-5 items-center justify-center rounded opacity-0 hover:bg-ui-hover group-hover:opacity-100"
              onClick={(e) => {
                e.stopPropagation()
                st().deleteSheet(s.id)
              }}
            >
              <X size={11} />
            </button>
          )}
        </div>
      ))}
      <span className="mx-0.5 h-4 w-px bg-ui-border" />
      <button title="New map sheet" className="flex h-7 w-7 items-center justify-center rounded-lg text-ui-muted hover:bg-ui-hover hover:text-ui-text" onClick={() => st().addSheet()}>
        <Plus size={15} />
      </button>
    </div>
  )
}

export function BottomBar() {
  const total = useStore((s) => Object.keys(activeSheet(s.file).nodes).length)
  const selCount = useStore((s) => s.selectedIds.length)
  const outlineOpen = useStore((s) => s.outlineOpen)
  const st = useStore.getState
  const rf = useReactFlow()
  const { zoom } = useViewport()
  const zoomMenu = usePopover()
  return (
    <footer className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between p-3">
      <SheetTabs />
      <div className="pointer-events-auto flex items-center gap-0.5 rounded-xl border border-ui-border bg-ui-panel/95 px-2 py-1 text-[12px] text-ui-muted shadow-sm backdrop-blur" data-testid="status-bar">
        <span className="px-2 tabular-nums">
          Topics: {selCount ? `${selCount} / ` : ''}
          {total}
        </span>
        <span className="mx-1 h-4 w-px bg-ui-border" />
        <div className="relative" ref={zoomMenu.ref}>
          <button className="flex h-7 items-center gap-0.5 rounded-md px-2 tabular-nums hover:bg-ui-hover hover:text-ui-text" onClick={() => zoomMenu.setOpen(!zoomMenu.open)}>
            {Math.round(zoom * 100)}% <ChevronDown size={11} />
          </button>
          {zoomMenu.open && (
            <div className="pop-in absolute bottom-9 left-0 z-50 w-28 rounded-xl border border-ui-border bg-ui-elevated p-1 shadow-ui">
              {[0.5, 0.75, 1, 1.25, 1.5, 2].map((z) => (
                <button
                  key={z}
                  className="block w-full rounded-md px-2.5 py-1 text-left text-[12.5px] text-ui-text hover:bg-ui-hover"
                  onClick={() => {
                    rf.zoomTo(z, { duration: 150 })
                    zoomMenu.setOpen(false)
                  }}
                >
                  {z * 100}%
                </button>
              ))}
              <button
                className="block w-full rounded-md px-2.5 py-1 text-left text-[12.5px] text-ui-text hover:bg-ui-hover"
                onClick={() => {
                  st().requestFit()
                  zoomMenu.setOpen(false)
                }}
              >
                Fit map
              </button>
            </div>
          )}
        </div>
        <span className="mx-1 h-4 w-px bg-ui-border" />
        <button
          title="Outline – read and edit the map as a document"
          className={`flex h-7 w-7 items-center justify-center rounded-md hover:bg-ui-hover hover:text-ui-text ${outlineOpen ? 'bg-ui-active text-ui-text shadow-sm' : ''}`}
          onClick={() => st().setUI({ outlineOpen: !outlineOpen })}
        >
          <ListTree size={15} />
        </button>
        <button title={`Zen mode – just the map, full screen (⇧${mod}F)`} data-testid="zen" className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-ui-hover hover:text-ui-text" onClick={() => st().toggleZen()}>
          <Expand size={14} />
        </button>
        <button title="Pitch – present this map" className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-ui-hover hover:text-ui-text" onClick={() => st().setUI({ pitchOpen: true })}>
          <Play size={14} />
        </button>
      </div>
    </footer>
  )
}
