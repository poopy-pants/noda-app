import { useState } from 'react'
import { useReactFlow, useViewport } from '@xyflow/react'
import { useStore as useZStore } from 'zustand'
import {
  Braces, CirclePlus, Download, Expand, FilePlus, FolderOpen, GitBranchPlus, ListPlus, Maximize, Moon, PanelRight, Redo2, Save, Smile,
  Settings, Spline, Sun, Undo2, ZoomIn, ZoomOut,
} from 'lucide-react'
import { useStore, undo, redo } from '../store/store'
import { exportMap, newMap, openMap, saveMap } from '../services/fileActions'
import { MenuButton, mod } from './controls'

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

const Divider = () => <span className="mx-1 h-5 w-px bg-ui-border" />

/** In the macOS desktop app the window buttons float over the top-left corner, so the title starts to their right. */
export const macDesktop =
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window && /Mac/.test(navigator.platform)

export function TopBar() {
  const title = useStore((s) => s.file.title)
  const dirty = useStore((s) => s.dirty)
  const filePath = useStore((s) => s.filePath)
  const appearance = useStore((s) => s.appearance)
  const panel = useStore((s) => s.panel)
  const inspectorOpen = useStore((s) => s.inspectorOpen)
  const hasSel = useStore((s) => s.selectedIds.length > 0)
  const canUndo = useZStore(useStore.temporal, (t) => t.pastStates.length > 0)
  const canRedo = useZStore(useStore.temporal, (t) => t.futureStates.length > 0)
  const st = useStore.getState
  const rf = useReactFlow()
  const { zoom } = useViewport()
  const [editingTitle, setEditingTitle] = useState(false)

  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex h-toolbar items-center justify-between gap-3 px-3 pt-2" data-testid="toolbar">
      <div
        data-tauri-drag-region
        className={`pointer-events-auto flex min-h-[40px] min-w-0 items-center gap-2.5 rounded-xl border border-ui-border bg-ui-panel/95 py-1 pr-3 shadow-sm backdrop-blur pl-3 ${macDesktop ? 'ml-[80px]' : ''}`}
      >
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
      </div>

      <div className="pointer-events-auto flex items-center rounded-xl border border-ui-border bg-ui-panel/95 px-1 shadow-sm backdrop-blur" data-testid="main-toolbar">
        <IconBtn title={`New map (${mod}N)`} onClick={() => newMap()} testId="new-map-btn">
          <FilePlus size={16} />
        </IconBtn>
        <IconBtn title={`Open… (${mod}O)`} onClick={() => openMap()}>
          <FolderOpen size={16} />
        </IconBtn>
        <IconBtn title={`Save (${mod}S)`} onClick={() => saveMap()}>
          <Save size={16} />
        </IconBtn>
        <MenuButton
          title="Export"
          icon={<Download size={16} />}
          items={[
            { label: 'PNG image', hint: '.png', onClick: () => exportMap('png') },
            { label: 'SVG vector', hint: '.svg', onClick: () => exportMap('svg') },
            { label: 'Markdown outline', hint: '.md', onClick: () => exportMap('md') },
            { label: 'Save as…', hint: `⇧${mod}S`, onClick: () => saveMap(true) },
          ]}
        />
        <Divider />
        <IconBtn title={`Undo (${mod}Z)`} onClick={undo} disabled={!canUndo}>
          <Undo2 size={16} />
        </IconBtn>
        <IconBtn title={`Redo (⇧${mod}Z)`} onClick={redo} disabled={!canRedo}>
          <Redo2 size={16} />
        </IconBtn>
        <Divider />
        <IconBtn title="Add subtopic (Tab)" onClick={() => st().addChild()} testId="add-child">
          <GitBranchPlus size={16} />
        </IconBtn>
        <IconBtn title="Add topic (Enter)" onClick={() => st().addSibling()} disabled={!hasSel}>
          <ListPlus size={16} />
        </IconBtn>
        <IconBtn title="Relationship" onClick={() => st().startRelationship()} disabled={!hasSel}>
          <Spline size={16} />
        </IconBtn>
        <IconBtn title="Summary" onClick={() => st().addSummary()} disabled={!hasSel}>
          <Braces size={16} />
        </IconBtn>
        <Divider />
        <IconBtn title={`Zoom out (${mod}-)`} onClick={() => rf.zoomOut({ duration: 150 })}>
          <ZoomOut size={16} />
        </IconBtn>
        <button
          className="h-8 w-12 rounded-md text-[12px] tabular-nums text-ui-muted hover:bg-ui-hover hover:text-ui-text"
          title="Reset to 100%"
          onClick={() => rf.zoomTo(1, { duration: 150 })}
        >
          {Math.round(zoom * 100)}%
        </button>
        <IconBtn title={`Zoom in (${mod}+)`} onClick={() => rf.zoomIn({ duration: 150 })}>
          <ZoomIn size={16} />
        </IconBtn>
        <IconBtn title={`Fit to view (${mod}0)`} onClick={() => st().requestFit()}>
          <Maximize size={15} />
        </IconBtn>
        <Divider />
        <IconBtn title={`New central topic (⇧${mod}Enter or right-click the canvas)`} onClick={() => st().addCentralTopic()} testId="add-central">
          <CirclePlus size={16} />
        </IconBtn>
        <IconBtn title={`Zen mode (⇧${mod}F)`} onClick={() => st().toggleZen()} testId="zen">
          <Expand size={15} />
        </IconBtn>
      </div>

      <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-ui-border bg-ui-panel/95 p-0.5 shadow-sm">
        <IconBtn title={appearance === 'light' ? 'Dark appearance' : 'Light appearance'} onClick={() => st().setPrefs({ appearanceMode: appearance === 'light' ? 'dark' : 'light' })}>
          {appearance === 'light' ? <Moon size={16} /> : <Sun size={16} />}
        </IconBtn>
        <IconBtn title={`Settings (${mod},)`} onClick={() => st().setUI({ settingsOpen: true })} testId="open-settings">
          <Settings size={16} />
        </IconBtn>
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
