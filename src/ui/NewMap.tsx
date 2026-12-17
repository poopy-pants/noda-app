import { useEffect } from 'react'
import { FileText, FolderOpen, X } from 'lucide-react'
import { useStore } from '../store/store'
import { createMap, openMap, openMapAt } from '../services/fileActions'
import { baseName, isTauri } from '../services/fileService'
import { STRUCTURES, StructureThumb } from './thumbs'
import { mod } from './controls'

const useEsc = (open: boolean, close: () => void) =>
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      close()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open, close])

const shortPath = (p: string) => {
  const dir = p.replace(/[\\/][^\\/]*$/, '')
  return dir.replace(/^\/Users\/[^/]+/, '~').replace(/^[A-Z]:\\Users\\[^\\]+/i, '~')
}

/** New Map: pick a layout to start from, or reopen something recent. */
export function NewMapWindow() {
  const open = useStore((s) => s.newMapOpen)
  const recent = useStore((s) => s.recent)
  const dirty = useStore((s) => s.dirty)
  const close = () => useStore.getState().setUI({ newMapOpen: false })
  useEsc(open, close)
  if (!open) return null
  const desktop = isTauri()
  const list = STRUCTURES.filter((s) => s.id !== 'logic-left')
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/35 backdrop-blur-[2px]" onMouseDown={close} data-testid="new-map">
      <div className="settings-in flex max-h-[calc(100vh-48px)] w-[min(760px,calc(100vw-48px))] flex-col overflow-hidden rounded-2xl border border-ui-border bg-ui-bg shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="relative flex items-center justify-center border-b border-ui-border bg-ui-panel/60 px-4 py-3">
          <div className="text-[13px] font-semibold text-ui-text">New map</div>
          <button onClick={close} title="Close (Esc)" className="absolute right-3 rounded-md p-1 text-ui-muted hover:bg-ui-hover hover:text-ui-text">
            <X size={16} />
          </button>
        </div>
        <div className="flex min-h-0 flex-1">
          <div className="flex-1 overflow-y-auto p-5">
            <div className="mb-3 text-[12.5px] font-semibold text-ui-muted">Start with a layout</div>
            <div className="grid grid-cols-3 gap-3">
              {list.map((s, i) => (
                <button
                  key={s.id}
                  autoFocus={i === 0}
                  onClick={() => void createMap(s.id)}
                  className="group flex flex-col items-start gap-2 rounded-xl border border-ui-border bg-ui-panel p-3 text-left outline-none transition hover:border-accent focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/40"
                >
                  <div className="flex h-[84px] w-full items-center justify-center rounded-lg bg-ui-field">
                    <StructureThumb id={s.id} w={132} h={70} />
                  </div>
                  <div>
                    <div className="text-[13px] font-medium text-ui-text">{s.name}</div>
                    <div className="text-[11.5px] text-ui-muted">{s.hint}</div>
                  </div>
                </button>
              ))}
            </div>
            <p className="mt-4 text-[12px] leading-snug text-ui-muted">
              The new map uses this map's theme. You can change the layout and look any time in the side panel.{dirty ? ' This map has unsaved changes, so you’ll be asked about them first.' : ''}
            </p>
          </div>
          {desktop && (
            <div className="flex w-[240px] shrink-0 flex-col border-l border-ui-border bg-ui-panel/40 p-4">
              <div className="mb-2 text-[12.5px] font-semibold text-ui-muted">Recent</div>
              <div className="min-h-0 flex-1 overflow-y-auto">
                {recent.length === 0 && <p className="text-[12px] leading-snug text-ui-muted">Maps you open or save show up here.</p>}
                {recent.map((p) => (
                  <button
                    key={p}
                    title={p}
                    onClick={() => {
                      close()
                      void openMapAt(p, true)
                    }}
                    className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-ui-hover"
                  >
                    <FileText size={14} className="mt-0.5 shrink-0 text-ui-muted" />
                    <span className="min-w-0">
                      <span className="block truncate text-[12.5px] text-ui-text">{baseName(p).replace(/\.(noda|json)$/i, '')}</span>
                      <span className="block truncate text-[11px] text-ui-muted">{shortPath(p)}</span>
                    </span>
                  </button>
                ))}
              </div>
              <button
                onClick={() => {
                  close()
                  void openMap()
                }}
                className="mt-3 flex h-8 items-center justify-center gap-1.5 rounded-md border border-ui-border bg-ui-field text-[12.5px] text-ui-text hover:bg-ui-hover"
              >
                <FolderOpen size={14} /> Open… <span className="text-ui-muted">{mod}O</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/** "Save changes first?" — shown before a map is replaced by a new or opened one. */
export function SavePrompt() {
  const q = useStore((s) => s.savePrompt)
  useEsc(!!q, () => q?.resolve('cancel'))
  if (!q) return null
  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/35 backdrop-blur-[2px]" data-testid="save-prompt">
      <div className="settings-in w-[min(400px,calc(100vw-48px))] rounded-2xl border border-ui-border bg-ui-bg p-5 shadow-2xl">
        <div className="text-[14px] font-semibold text-ui-text">Save changes to “{q.title}”?</div>
        <p className="mt-1.5 text-[13px] leading-snug text-ui-muted">You’re {q.action}. Changes you haven’t saved will be lost if you don’t save them.</p>
        <div className="mt-5 flex items-center gap-2">
          <button onClick={() => q.resolve('discard')} className="h-8 rounded-md px-3 text-[13px] text-ui-muted hover:bg-ui-hover hover:text-ui-text">
            Don’t save
          </button>
          <div className="flex-1" />
          <button onClick={() => q.resolve('cancel')} className="h-8 rounded-md border border-ui-border bg-ui-field px-3 text-[13px] text-ui-text hover:bg-ui-hover">
            Cancel
          </button>
          <button autoFocus onClick={() => q.resolve('save')} className="h-8 rounded-md bg-accent px-3 text-[13px] font-semibold text-white hover:bg-accent-strong">
            Save
          </button>
        </div>
      </div>
    </div>
  )
}

