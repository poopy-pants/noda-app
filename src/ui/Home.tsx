import { useEffect, useMemo, useState } from 'react'
import { Clock, FolderOpen, Home as HomeIcon, Plus, Search, Settings, X } from 'lucide-react'
import { ICON_PICTURES, useStore, activeSheet } from '../store/store'
import { newMap, openMap, openMapAt, stripMapExt } from '../services/fileActions'
import { baseName, isTauri } from '../services/fileService'
import { computeLayout } from '../layout/engine'
import { layoutToSvg } from '../services/exporters'
import { normalizeFile } from '../model/defaults'
import type { Sheet } from '../model/types'

/** Renders a sheet to a small picture, the same way PNG export draws it. */
function sheetPicture(sheet: Sheet): string {
  const { svg } = layoutToSvg(computeLayout(sheet), 40)
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

const pictures = new Map<string, string | 'missing'>()

/** A recent file's thumbnail, read from disk once and kept for the session. */
function FileThumb({ path }: { path: string }) {
  const [pic, setPic] = useState(pictures.get(path))
  useEffect(() => {
    if (pictures.has(path)) return
    let live = true
    const t = window.setTimeout(async () => {
      try {
        const { readTextFile } = await import('@tauri-apps/plugin-fs')
        const file = normalizeFile(JSON.parse(await readTextFile(path)))
        const sheet = file.sheets.find((s) => s.id === file.activeSheetId) ?? file.sheets[0]
        pictures.set(path, sheetPicture(sheet))
      } catch {
        pictures.set(path, 'missing')
      }
      if (live) setPic(pictures.get(path))
    }, 30)
    return () => {
      live = false
      window.clearTimeout(t)
    }
  }, [path])
  if (pic === 'missing') return <span className="text-[12px] text-ui-subtle">File not found</span>
  if (!pic) return <span className="h-4 w-4 animate-spin rounded-full border-2 border-ui-border border-t-accent" />
  return <img src={pic} alt="" draggable={false} className="h-full w-full object-contain" />
}

const tile = 'group flex flex-col gap-2.5 text-left outline-none'
const card =
  'relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-xl border border-ui-border bg-white p-3 shadow-sm transition group-hover:border-accent group-hover:shadow-md group-focus-visible:border-accent'

/** Home: your recent maps at a glance, plus new and open. */
export function HomeScreen() {
  const open = useStore((s) => s.homeOpen)
  const icon = useStore((s) => s.prefs.icon)
  const recent = useStore((s) => s.recent)
  const filePath = useStore((s) => s.filePath)
  const file = useStore((s) => s.file)
  const [q, setQ] = useState('')
  const close = () => useStore.getState().setUI({ homeOpen: false })

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      close()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open])

  // the map that's open now is drawn live, so it's always up to date
  const sheet = activeSheet(file)
  const currentPic = useMemo(() => (open ? sheetPicture(sheet) : ''), [open, sheet])
  // a saved file's picture may be stale after editing it here
  useEffect(() => {
    if (filePath) pictures.delete(filePath)
  }, [filePath, file])

  if (!open) return null
  const desktop = isTauri()
  const term = q.trim().toLowerCase()
  const others = recent.filter((p) => p !== filePath).filter((p) => !term || baseName(p).toLowerCase().includes(term))
  const showCurrent = !term || file.title.toLowerCase().includes(term)

  return (
    <div className="fixed inset-0 z-[85] flex bg-ui-bg" data-testid="home">
      <aside className="flex w-[240px] shrink-0 flex-col border-r border-ui-border bg-ui-panel px-3 pb-4 pt-14" data-tauri-drag-region>
        <div className="mb-5 flex items-center gap-2.5 px-2">
          <img src={ICON_PICTURES[icon]} alt="" className="h-8 w-8" />
          <span className="text-[15px] font-semibold text-ui-text">Noda</span>
        </div>
        <button
          className="mb-3 flex h-9 items-center justify-center gap-2 rounded-lg bg-accent text-[13px] font-semibold text-white hover:bg-accent-strong"
          onClick={() => {
            close()
            newMap()
          }}
        >
          <Plus size={16} /> New map
        </button>
        <button className="flex h-9 items-center gap-2.5 rounded-lg bg-ui-active px-2.5 text-[13px] font-medium text-ui-text">
          <Clock size={16} /> Recents
        </button>
        <button
          className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] text-ui-muted hover:bg-ui-hover hover:text-ui-text"
          onClick={() => {
            close()
            void openMap()
          }}
        >
          <FolderOpen size={16} /> Open file…
        </button>
        <div className="flex-1" />
        <button
          className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] text-ui-muted hover:bg-ui-hover hover:text-ui-text"
          onClick={() => useStore.getState().setUI({ settingsOpen: true })}
        >
          <Settings size={16} /> Settings
        </button>
      </aside>

      <main className="scroll-thin flex min-w-0 flex-1 flex-col overflow-y-auto">
        <header className="sticky top-0 z-10 flex items-center gap-3 bg-ui-bg/90 px-8 pb-4 pt-6 backdrop-blur" data-tauri-drag-region>
          <h1 className="flex-1 text-[24px] font-bold text-ui-text" data-tauri-drag-region>
            Recents
          </h1>
          <label className="flex h-9 w-[240px] items-center gap-2 rounded-full border border-ui-border bg-ui-field px-3 text-ui-muted focus-within:border-accent">
            <Search size={15} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search maps" className="w-full bg-transparent text-[13px] text-ui-text outline-none" data-testid="home-search" />
          </label>
          <button onClick={close} title="Back to the map (Esc)" className="flex h-9 w-9 items-center justify-center rounded-full border border-ui-border text-ui-muted hover:bg-ui-hover hover:text-ui-text">
            <X size={16} />
          </button>
        </header>

        <div className="grid gap-x-6 gap-y-7 px-8 pb-10" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
          {!term && (
            <button
              className={tile}
              onClick={() => {
                close()
                newMap()
              }}
              autoFocus
            >
              <div className={`${card} !bg-ui-panel`}>
                <Plus size={44} strokeWidth={1.25} className="text-ui-muted transition group-hover:text-accent" />
              </div>
              <div className="px-1 text-center text-[13px] font-medium text-ui-text">New map</div>
            </button>
          )}
          {showCurrent && (
            <button className={tile} onClick={close} data-testid="home-current">
              <div className={card} style={{ background: sheet.settings.background ?? undefined }}>
                <img src={currentPic} alt="" draggable={false} className="h-full w-full object-contain" />
                <span className="absolute left-2 top-2 rounded-full bg-accent px-2 py-0.5 text-[10.5px] font-semibold text-white">Open now</span>
              </div>
              <div className="truncate px-1 text-center text-[13px] font-medium text-ui-text">{file.title}</div>
            </button>
          )}
          {others.map((p) => (
            <div key={p} className="group/rec relative">
              <button className={`${tile} w-full`} title={p} onClick={() => { close(); void openMapAt(p, true) }} data-testid="home-recent">
                <div className={card}>
                  <FileThumb path={p} />
                </div>
                <div className="truncate px-1 text-center text-[13px] font-medium text-ui-text">{stripMapExt(baseName(p))}</div>
              </button>
              <button
                title="Remove from Recents"
                className="absolute right-2 top-2 hidden h-6 w-6 items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/75 group-hover/rec:flex"
                onClick={() => useStore.getState().forgetRecent(p)}
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
        {!desktop && (
          <p className="px-8 pb-8 text-[12.5px] text-ui-muted">Maps you open and save in the desktop app show up here.</p>
        )}
        {desktop && others.length === 0 && !term && (
          <p className="px-8 pb-8 text-[12.5px] text-ui-muted">Maps you open or save show up here.</p>
        )}
      </main>
    </div>
  )
}

/** The house button beside the map title. */
export function HomeButton() {
  return (
    <button
      title="Home – recent maps"
      aria-label="Home"
      data-testid="home-btn"
      onClick={() => useStore.getState().setUI({ homeOpen: true })}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ui-segment text-ui-text hover:bg-ui-hover"
    >
      <HomeIcon size={16} />
    </button>
  )
}
