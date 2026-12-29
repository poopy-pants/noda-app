import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Heart, Info, Keyboard, MonitorPlay, PenLine, Search, Settings as Gear, X } from 'lucide-react'
import { ICON_PICTURES, useStore, type Prefs } from '../store/store'
import { Select, Toggle, mod } from './controls'
import { checkForUpdatesNow, isDesktop } from './UpdatePrompt'
import { macDesktop } from './TopBar'

type Tab = 'general' | 'editor' | 'pitch' | 'shortcuts' | 'about'
const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'general', label: 'General', icon: <Gear size={22} strokeWidth={1.6} /> },
  { id: 'editor', label: 'Editor', icon: <PenLine size={22} strokeWidth={1.6} /> },
  { id: 'pitch', label: 'Pitch', icon: <MonitorPlay size={22} strokeWidth={1.6} /> },
  { id: 'shortcuts', label: 'Shortcuts', icon: <Keyboard size={22} strokeWidth={1.6} /> },
  { id: 'about', label: 'About', icon: <Info size={22} strokeWidth={1.6} /> },
]

/** A rounded group of settings rows, like macOS System Settings. */
function Card({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-ui-border overflow-hidden rounded-xl border border-ui-border bg-ui-panel">{children}</div>
}
function Item({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 px-4 py-3">
      <div className="min-w-0">
        <div className="text-[13.5px] text-ui-text">{label}</div>
        {hint && <div className="mt-0.5 text-[12px] leading-snug text-ui-muted">{hint}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}
const ICONS: { id: Prefs['icon']; label: string }[] = [
  { id: 'blue', label: 'Blue' },
  { id: 'light', label: 'Light' },
]

const Heading = ({ children }: { children: ReactNode }) => <div className="mb-2 mt-5 px-1 text-[12.5px] font-semibold text-ui-muted first:mt-0">{children}</div>

function General({ p, set }: { p: Prefs; set: (x: Partial<Prefs>) => void }) {
  const [version, setVersion] = useState<string | null>(null)
  useEffect(() => {
    if (!isDesktop) return
    import('@tauri-apps/api/app').then((m) => m.getVersion()).then(setVersion).catch(() => {})
  }, [])
  return (
    <>
      <Card>
        <Item label="Appearance">
          <Select value={p.appearanceMode} className="w-40" options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'Follow system' }]} onChange={(v) => set({ appearanceMode: v })} />
        </Item>
        <Item label="App icon" hint={isDesktop ? `In the ${macDesktop ? 'Dock' : 'taskbar'} while Noda is open. Closed, it's blue.` : 'Only in the desktop app.'}>
          <div className="flex gap-3" role="group" aria-label="App icon">
            {ICONS.map((i) => (
              <button key={i.id} onClick={() => set({ icon: i.id })} aria-pressed={p.icon === i.id} data-app-icon={i.id} className="flex flex-col items-center gap-1.5">
                <img src={ICON_PICTURES[i.id]} alt="" draggable={false} className={`h-12 w-12 rounded-[11px] ${p.icon === i.id ? 'ring-2 ring-accent ring-offset-2 ring-offset-ui-panel' : ''}`} />
                <span className={`text-[12px] ${p.icon === i.id ? 'font-semibold text-ui-text' : 'text-ui-muted'}`}>{i.label}</span>
              </button>
            ))}
          </div>
        </Item>
        <Item label="Reopen where you left off" hint="Start with the map you had open last time. Off: start with a blank map.">
          <Toggle checked={p.reopenLast} onChange={(v) => set({ reopenLast: v })} />
        </Item>
        <Item label="Full screen for Pitch and Zen" hint="Pitch and Zen mode fill the whole screen. Esc brings the window back.">
          <Toggle checked={p.fullscreen} onChange={(v) => set({ fullscreen: v })} />
        </Item>
      </Card>
      <Heading>Updates</Heading>
      <Card>
        <Item label="Check for updates when Noda opens" hint="Noda asks GitHub for a newer version. Nothing else is sent.">
          <Toggle checked={p.autoUpdate} onChange={(v) => set({ autoUpdate: v })} />
        </Item>
        <Item label={isDesktop ? `You have Noda ${version ?? ''}` : 'Updates'} hint={isDesktop ? undefined : 'Only in the desktop app.'}>
          <button
            disabled={!isDesktop}
            onClick={() => checkForUpdatesNow()}
            className="h-7 rounded-md border border-ui-border bg-ui-field px-3 text-[12.5px] text-ui-text hover:bg-ui-hover disabled:opacity-50"
          >
            Check now
          </button>
        </Item>
      </Card>
    </>
  )
}

function Editor({ p, set }: { p: Prefs; set: (x: Partial<Prefs>) => void }) {
  return (
    <>
      <Card>
        <Item label="Zoom when a map opens">
          <Select value={p.zoom} className="w-40" options={[{ value: 'fit', label: 'Fit the whole map' }, { value: '0.75', label: '75%' }, { value: '1', label: '100%' }, { value: '1.25', label: '125%' }]} onChange={(v) => set({ zoom: v })} />
        </Item>
        <Item label="New maps use your last structure & theme" hint="Off: new maps start as a plain mind map in the current theme.">
          <Toggle checked={p.newMapUsesLast} onChange={(v) => set({ newMapUsesLast: v })} />
        </Item>
        <Item label="Right-click on empty canvas">
          <Select value={p.rightClick} className="w-44" options={[{ value: 'menu', label: 'Show a menu' }, { value: 'topic', label: 'Add a central topic' }]} onChange={(v) => set({ rightClick: v })} />
        </Item>
        <Item label="Check spelling while typing">
          <Toggle checked={p.spellcheck} onChange={(v) => set({ spellcheck: v })} />
        </Item>
      </Card>
      <Heading>When a topic is selected</Heading>
      <Card>
        <Item label="Show floating toolbar" hint="The small bar above a selected topic: add, relationship, summary, markers, delete.">
          <Toggle checked={p.floatingToolbar} onChange={(v) => set({ floatingToolbar: v })} />
        </Item>
        <Item label="Show + buttons" hint="Quick-add buttons beside a selected topic.">
          <Toggle checked={p.addButtons} onChange={(v) => set({ addButtons: v })} />
        </Item>
      </Card>
    </>
  )
}

const LOOKS: { id: Prefs['pitchTheme']; label: string; bg: string; ink: string }[] = [
  { id: 'noir', label: 'Noir', bg: '#000', ink: '#fff' },
  { id: 'paper', label: 'Paper', bg: '#F4EFE6', ink: '#1E1B17' },
  { id: 'colour', label: 'Colour', bg: '#E5484D', ink: '#fff' },
]
function Pitch({ p, set }: { p: Prefs; set: (x: Partial<Prefs>) => void }) {
  return (
    <>
      <Heading>Defaults for new maps</Heading>
      <Card>
        <div className="px-4 py-3">
          <div className="mb-2.5 text-[13.5px] text-ui-text">Look</div>
          <div className="grid grid-cols-3 gap-3">
            {LOOKS.map((l) => (
              <button key={l.id} onClick={() => set({ pitchTheme: l.id })} className="flex flex-col items-center gap-1.5">
                <div
                  className={`flex aspect-video w-full flex-col justify-center rounded-lg px-3 text-left ${p.pitchTheme === l.id ? 'ring-2 ring-accent ring-offset-2 ring-offset-ui-panel' : 'ring-1 ring-ui-border'}`}
                  style={{ background: l.bg, color: l.ink, fontFamily: l.id === 'paper' ? 'Georgia, serif' : undefined }}
                >
                  <div className="text-[13px] font-bold">Big idea</div>
                  <div className="mt-1 flex items-center gap-1 text-[8px] opacity-80">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: l.id === 'colour' ? '#fff' : '#E5484D' }} />
                    First point
                  </div>
                </div>
                <span className={`text-[12px] ${p.pitchTheme === l.id ? 'font-semibold text-ui-text' : 'text-ui-muted'}`}>{l.label}</span>
              </button>
            ))}
          </div>
        </div>
        <Item label="Aspect ratio">
          <Select value={p.pitchAspect} className="w-40" options={[{ value: 'auto', label: 'Fill the screen' }, { value: '16:9', label: '16:9' }, { value: '4:3', label: '4:3' }]} onChange={(v) => set({ pitchAspect: v })} />
        </Item>
        <Item label="Delivery">
          <Select value={p.pitchDelivery} className="w-52" options={[{ value: 'one', label: 'One by one – drill in' }, { value: 'breadth', label: 'One by one – then drill in' }, { value: 'all', label: 'A topic and all its subtopics' }]} onChange={(v) => set({ pitchDelivery: v })} />
        </Item>
      </Card>
      <p className="mt-3 px-1 text-[12px] leading-snug text-ui-muted">Each map keeps its own Pitch settings, so these apply to maps you create from now on. To change the map you have open, use the Pitch tab in the side panel.</p>
    </>
  )
}

const SHORTCUTS: { group: string; items: [string, string][] }[] = [
  {
    group: 'Files',
    items: [[`${mod}S`, 'Save'], [`⇧${mod}S`, 'Save as'], [`${mod}O`, 'Open'], [`${mod}N`, 'New map'], [`${mod}E`, 'Export as PNG'], [`${mod},`, 'Settings']],
  },
  {
    group: 'Topics',
    items: [
      ['Tab', 'Add subtopic'], ['Enter', 'Add topic after'], ['⇧Enter', 'Add topic before'], [`⇧${mod}Enter`, 'New central topic'],
      ['F2 / Space', 'Edit topic text'], ['Delete', 'Delete topic and its branch'], ['Arrow keys', 'Move between topics'], ['⌥↑ / ⌥↓', 'Reorder among siblings'],
      [`${mod}C / X / V`, 'Copy, cut, paste branches'], [`${mod}/`, 'Collapse or expand'], [`⇧${mod}H`, 'Home – recent maps'], ['Esc', 'Leave Pitch or Zen mode'], [`${mod}L`, 'Make checklist'], [`${mod}Enter`, 'Tick checklist item'], [`${mod}B`, 'Bold'], [`${mod}I`, 'Italic'],
    ],
  },
  { group: 'Edit', items: [[`${mod}Z`, 'Undo'], [`⇧${mod}Z`, 'Redo']] },
  { group: 'View', items: [[`${mod}=`, 'Zoom in'], [`${mod}-`, 'Zoom out'], [`${mod}0`, 'Fit the map'], [`⇧${mod}F`, 'Zen mode'], ['Esc', 'Clear selection / leave Zen']] },
  { group: 'Pitch', items: [['→ / Space', 'Next step'], ['←', 'Previous step'], ['Home / End', 'First / last step'], ['Esc', 'Leave Pitch']] },
]
function Shortcuts() {
  const [q, setQ] = useState('')
  const groups = useMemo(() => {
    const t = q.trim().toLowerCase()
    return SHORTCUTS.map((g) => ({ ...g, items: g.items.filter(([k, a]) => !t || a.toLowerCase().includes(t) || k.toLowerCase().includes(t)) })).filter((g) => g.items.length)
  }, [q])
  return (
    <>
      <div className="relative mb-4">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ui-muted" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          placeholder="Search shortcuts"
          className="h-8 w-full rounded-lg border border-ui-border bg-ui-field pl-8 pr-3 text-[13px] text-ui-text outline-none placeholder:text-ui-muted focus:border-accent"
        />
      </div>
      {groups.map((g) => (
        <div key={g.group}>
          <Heading>{g.group}</Heading>
          <Card>
            {g.items.map(([k, a]) => (
              <div key={a + k} className="flex items-center justify-between px-4 py-2">
                <span className="text-[13px] text-ui-text">{a}</span>
                <kbd className="rounded-md border border-ui-border bg-ui-field px-2 py-0.5 font-sans text-[12px] text-ui-muted">{k}</kbd>
              </div>
            ))}
          </Card>
        </div>
      ))}
      {!groups.length && <p className="px-1 text-[13px] text-ui-muted">No shortcut matches “{q}”.</p>}
    </>
  )
}

function About() {
  const icon = useStore((s) => s.prefs.icon)
  const [version, setVersion] = useState<string | null>(null)
  useEffect(() => {
    if (!isDesktop) return
    import('@tauri-apps/api/app').then((m) => m.getVersion()).then(setVersion).catch(() => {})
  }, [])
  return (
    <div className="flex min-h-full flex-col items-center justify-center pb-4 text-center">
      <img src={ICON_PICTURES[icon]} alt="" className="h-20 w-20" />
      <div className="mt-3 text-[20px] font-bold text-ui-text">Noda</div>
      <div className="text-[13px] text-ui-muted">{version ? `Version ${version}` : 'Web version'}</div>
      <p className="mt-4 max-w-sm text-[13px] leading-relaxed text-ui-muted">
        A calm, fast mind mapping app. No accounts, no cloud, no tracking. Your maps are <b className="text-ui-text">.noda</b> files on your own computer.
      </p>
      <p className="mt-3 flex items-center gap-1.5 text-[13px] font-medium text-ui-text">
        Doing it for the love <Heart size={14} className="fill-[#E5484D] text-[#E5484D]" />
      </p>
    </div>
  )
}

export function SettingsWindow() {
  const open = useStore((s) => s.settingsOpen)
  const prefs = useStore((s) => s.prefs)
  const setPrefs = useStore((s) => s.setPrefs)
  const [tab, setTab] = useState<Tab>('general')
  const close = () => useStore.getState().setUI({ settingsOpen: false })

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        close()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/35 backdrop-blur-[2px]" onMouseDown={close} data-testid="settings">
      <div
        className="settings-in flex h-[min(640px,calc(100vh-48px))] w-[min(640px,calc(100vw-48px))] flex-col overflow-hidden rounded-2xl border border-ui-border bg-ui-bg shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="relative border-b border-ui-border bg-ui-panel/60 px-4 pb-2 pt-3">
          <div className="text-center text-[13px] font-semibold text-ui-text">Settings</div>
          <button onClick={close} title="Close (Esc)" className="absolute right-3 top-2.5 rounded-md p-1 text-ui-muted hover:bg-ui-hover hover:text-ui-text">
            <X size={16} />
          </button>
          <div className="mt-2 flex justify-center gap-1">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex w-[86px] flex-col items-center gap-1 rounded-lg py-1.5 text-[12px] transition-colors ${tab === t.id ? 'bg-ui-active text-ui-text' : 'text-ui-muted hover:bg-ui-hover hover:text-ui-text'}`}
              >
                {t.icon}
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {tab === 'general' && <General p={prefs} set={setPrefs} />}
          {tab === 'editor' && <Editor p={prefs} set={setPrefs} />}
          {tab === 'pitch' && <Pitch p={prefs} set={setPrefs} />}
          {tab === 'shortcuts' && <Shortcuts />}
          {tab === 'about' && <About />}
        </div>
      </div>
    </div>
  )
}
