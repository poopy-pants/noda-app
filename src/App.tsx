import { useEffect, useRef } from 'react'
import { ReactFlowProvider } from '@xyflow/react'
import { useStore } from './store/store'
import { watchMenu, watchOpenedFiles } from './services/fileActions'
import { MapCanvas } from './canvas/MapCanvas'
import { TopBar, macDesktop } from './ui/TopBar'
import { BottomBar } from './ui/BottomBar'
import { Inspector } from './ui/Inspector'
import { Outliner } from './ui/Outliner'
import { PitchMode } from './ui/PitchMode'
import { appFullscreen, getPitchScreen } from './services/fullscreen'
import { useKeyboard } from './ui/useKeyboard'
import { UpdatePrompt, isDesktop } from './ui/UpdatePrompt'
import { SettingsWindow } from './ui/Settings'
import { HomeScreen } from './ui/Home'
import { NewMapWindow, SavePrompt } from './ui/NewMap'
import { ContextMenu } from './canvas/ContextMenu'

function Toast() {
  const toast = useStore((s) => s.toast)
  if (!toast) return null
  return (
    <div className="pop-in pointer-events-none fixed bottom-20 left-1/2 z-[95] -translate-x-1/2 rounded-lg bg-[#1F2430]/92 px-3.5 py-2 text-[13px] text-white shadow-ui" role="status">
      {toast}
    </div>
  )
}

function Shell() {
  useKeyboard()
  const appearance = useStore((s) => s.appearance)
  const inspectorOpen = useStore((s) => s.inspectorOpen)
  const pitchOpen = useStore((s) => s.pitchOpen)
  const zenOn = useStore((s) => s.zen)
  const fullPref = useStore((s) => s.prefs.fullscreen)
  // Pitch and Zen both go full screen; leaving them puts the window back
  const fullSeen = useRef(false)
  // when the slides go to another display, this window stays as it is (it becomes the presenter view)
  const wantFull = fullPref && ((pitchOpen && !getPitchScreen()) || zenOn)
  useEffect(() => {
    if (wantFull) fullSeen.current = true
    if (fullSeen.current) void appFullscreen(wantFull)
  }, [wantFull])
  const zen = useStore((s) => s.zen)
  const dirty = useStore((s) => s.dirty)
  const title = useStore((s) => s.file.title)

  useEffect(() => {
    void watchOpenedFiles()
    void watchMenu()
  }, [])
  // the icon chosen in Settings lasts while Noda is open, so it is put on again at every start
  const icon = useStore((s) => s.prefs.icon)
  const iconWorn = useRef<string>('blue')
  useEffect(() => {
    if (!isDesktop || icon === iconWorn.current) return
    iconWorn.current = icon
    import('@tauri-apps/api/core').then((m) => m.invoke('set_icon', { icon })).catch(() => {})
  }, [icon])
  useEffect(() => {
    document.documentElement.dataset.appearance = appearance
  }, [appearance])
  useEffect(() => {
    document.title = `${dirty ? '• ' : ''}${title} — Noda`
  }, [dirty, title])

  // Zen mode keeps the same canvas (so the view doesn't jump) and hides every tool around it.
  return (
    <div className={`flex h-full w-full text-ui-text ${zen ? '' : 'gap-2 bg-ui-bg p-2'}`} data-zen={zen || undefined}>
      <main className={`relative min-w-0 flex-1 overflow-hidden ${zen ? '' : 'rounded-xl border border-ui-border'}`}>
        <MapCanvas />
        {/* thin strip so the desktop window can still be dragged by its top edge */}
        {macDesktop && <div data-tauri-drag-region className="absolute inset-x-0 top-0 z-10 h-2.5" />}
        {zen ? (
          <button
            className="absolute right-3 top-3 z-20 rounded-lg border border-ui-border bg-ui-panel/90 px-2.5 py-1 text-[12px] text-ui-muted opacity-0 shadow-sm transition-opacity hover:opacity-100 focus:opacity-100"
            onClick={() => useStore.getState().setUI({ zen: false })}
            data-testid="exit-zen"
          >
            Exit Zen (Esc)
          </button>
        ) : (
          <>
            <TopBar />
            <Outliner />
            <BottomBar />
          </>
        )}
      </main>
      {inspectorOpen && !zen && <Inspector />}
      {pitchOpen && <PitchMode />}
      <UpdatePrompt />
      <HomeScreen />
      <SettingsWindow />
      <Toast />
      <NewMapWindow />
      <SavePrompt />
      <ContextMenu />
    </div>
  )
}

export default function App() {
  return (
    <ReactFlowProvider>
      <Shell />
    </ReactFlowProvider>
  )
}
