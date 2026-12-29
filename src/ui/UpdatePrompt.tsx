import { useEffect, useRef, useState } from 'react'
import { Download, X } from 'lucide-react'
import { ICON_PICTURES, flushAutosave, useStore } from '../store/store'

/**
 * When the desktop app opens, ask GitHub (poopy-pants/noda-app releases) whether a newer Noda exists.
 * If so, offer Update / Not now. Update downloads, installs, then quits and reopens Noda.
 * In the browser build there is nothing to update, so this renders nothing.
 */
type UpdateHandle = Awaited<ReturnType<typeof import('@tauri-apps/plugin-updater').check>>

type Phase =
  | { kind: 'idle' }
  | { kind: 'available' }
  | { kind: 'downloading'; done: number; total: number | null }
  | { kind: 'installing' }
  | { kind: 'restarting' }
  | { kind: 'error'; message: string }

export const isDesktop = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

const CHECK_EVENT = 'noda:check-updates'
/** Ask GitHub right now and report the result (used by the “Check for updates” button). */
export const checkForUpdatesNow = () => window.dispatchEvent(new Event(CHECK_EVENT))

export function UpdatePrompt() {
  const icon = useStore((s) => s.prefs.icon)
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })
  const update = useRef<NonNullable<UpdateHandle> | null>(null)

  useEffect(() => {
    if (!isDesktop) return
    let cancelled = false
    const run = async (manual: boolean) => {
      const toast = useStore.getState().showToast
      if (manual) toast('Checking GitHub for updates…')
      try {
        const { check } = await import('@tauri-apps/plugin-updater')
        const found = await check({ timeout: 15000 })
        if (cancelled) return
        if (found) {
          update.current = found
          useStore.getState().setUI({ toast: null })
          setPhase({ kind: 'available' })
        } else if (manual) {
          const { getVersion } = await import('@tauri-apps/api/app')
          toast(`You have the latest version (Noda ${await getVersion()})`)
        }
      } catch (err) {
        // On launch stay quiet (offline, GitHub unreachable…); when asked, say what happened.
        console.warn('Update check failed:', err)
        if (manual && !cancelled) toast('Couldn’t check for updates — no update file on GitHub yet, or you’re offline')
      }
    }
    const t = window.setTimeout(() => useStore.getState().prefs.autoUpdate && run(false), 1200)
    const onManual = () => run(true)
    window.addEventListener(CHECK_EVENT, onManual)
    return () => {
      cancelled = true
      window.clearTimeout(t)
      window.removeEventListener(CHECK_EVENT, onManual)
    }
  }, [])

  const dismiss = () => {
    setPhase({ kind: 'idle' })
  }

  const install = async () => {
    const u = update.current
    if (!u) return
    setPhase({ kind: 'downloading', done: 0, total: null })
    try {
      let done = 0
      let total: number | null = null
      await u.downloadAndInstall((ev) => {
        if (ev.event === 'Started') {
          total = ev.data.contentLength ?? null
          setPhase({ kind: 'downloading', done: 0, total })
        } else if (ev.event === 'Progress') {
          done += ev.data.chunkLength
          setPhase({ kind: 'downloading', done, total })
        } else if (ev.event === 'Finished') {
          setPhase({ kind: 'installing' })
        }
      })
      setPhase({ kind: 'restarting' })
      flushAutosave() // the open map comes back exactly as it was after the restart
      // reopen through macOS so the Dock keeps its one Noda icon; fall back to a plain restart
      try {
        const { invoke } = await import('@tauri-apps/api/core')
        await invoke('relaunch_app')
      } catch {
        const { relaunch } = await import('@tauri-apps/plugin-process')
        await relaunch()
      }
    } catch (err) {
      setPhase({ kind: 'error', message: err instanceof Error ? err.message : String(err) })
    }
  }

  const open = phase.kind !== 'idle'
  // While the prompt is up, Enter = Update and Esc = Not now; keep keys away from the map behind it.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      e.stopPropagation()
      if (e.key === 'Escape' && (phase.kind === 'available' || phase.kind === 'error')) {
        e.preventDefault()
        dismiss()
      } else if (e.key === 'Enter' && phase.kind === 'available') {
        e.preventDefault()
        install()
      } else if (e.key === 'Tab') {
        return // let focus move between the buttons
      } else {
        e.preventDefault()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, phase.kind])

  if (!open) return null
  const u = update.current
  const busy = phase.kind === 'downloading' || phase.kind === 'installing' || phase.kind === 'restarting'
  const pct = phase.kind === 'downloading' && phase.total ? Math.min(100, Math.round((phase.done / phase.total) * 100)) : null
  const notes = u?.body?.trim()

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/35 backdrop-blur-[2px]" data-testid="update-prompt">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="update-title"
        className="pop-in relative w-[380px] rounded-2xl border border-ui-border bg-ui-panel p-5 text-ui-text shadow-ui"
      >
        {!busy && (
          <button
            className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-md text-ui-subtle hover:bg-ui-hover hover:text-ui-text"
            onClick={dismiss}
            title="Not now (Esc)"
          >
            <X size={15} />
          </button>
        )}
        <div className="flex items-center gap-3">
          <img src={ICON_PICTURES[icon]} alt="" className="h-12 w-12 shrink-0" />
          <div className="min-w-0">
            <h2 id="update-title" className="text-[15px] font-semibold leading-tight">
              {phase.kind === 'error' ? 'The update didn’t finish' : 'A new version of Noda is ready'}
            </h2>
            <p className="mt-1 text-[12.5px] text-ui-muted">
              {u ? (
                <>
                  Noda {u.version} is available — you have {u.currentVersion}.
                </>
              ) : null}
            </p>
          </div>
        </div>

        {notes && phase.kind === 'available' && (
          <div className="mt-4 max-h-36 overflow-auto whitespace-pre-wrap rounded-lg border border-ui-border bg-ui-field px-3 py-2 text-[12.5px] leading-relaxed text-ui-muted">
            {notes}
          </div>
        )}

        {busy && (
          <div className="mt-5" data-testid="update-progress">
            <div className="mb-1.5 flex justify-between text-[12px] text-ui-muted">
              <span>
                {phase.kind === 'downloading' ? 'Downloading update…' : phase.kind === 'installing' ? 'Installing…' : 'Restarting Noda…'}
              </span>
              {pct !== null && phase.kind === 'downloading' && <span className="tabular-nums">{pct}%</span>}
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-ui-segment">
              <div
                className={`h-full rounded-full bg-accent transition-[width] duration-200 ${pct === null && phase.kind === 'downloading' ? 'w-1/3 animate-pulse' : ''}`}
                style={pct !== null || phase.kind !== 'downloading' ? { width: `${phase.kind === 'downloading' ? pct : 100}%` } : undefined}
              />
            </div>
            <p className="mt-3 text-[12px] text-ui-subtle">Your map is kept and will reopen as it was.</p>
          </div>
        )}

        {phase.kind === 'error' && (
          <p className="mt-4 rounded-lg border border-ui-border bg-ui-field px-3 py-2 text-[12.5px] text-ui-muted">
            {phase.message || 'Something went wrong while downloading.'} Your current version still works.
          </p>
        )}

        {!busy && (
          <div className="mt-5 flex justify-end gap-2">
            <button
              className="h-9 rounded-lg border border-ui-border bg-ui-panel px-4 text-[13px] font-medium text-ui-text hover:bg-ui-hover"
              onClick={dismiss}
              data-testid="update-cancel"
            >
              {phase.kind === 'error' ? 'Close' : 'Not now'}
            </button>
            <button
              autoFocus
              className="flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-[13px] font-medium text-white hover:bg-accent-strong"
              onClick={install}
              data-testid="update-confirm"
            >
              <Download size={14} />
              {phase.kind === 'error' ? 'Try again' : 'Update'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
