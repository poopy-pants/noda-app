import { useEffect, useRef, useState } from 'react'
import {
  AlignCenter, AlignLeft, AlignRight, Bold, ChevronDown, Italic, Play, Plus, RotateCcw, Square, Strikethrough,
  Underline, Diamond, RectangleHorizontal, Minus, Trash2,
} from 'lucide-react'
import { useStore, activeSheet } from '../store/store'
import type { BranchLayout, ConnectorId, FontId, LineWidthId, PitchSettings, ShapeId, StructureId } from '../model/types'
import { FONTS, PALETTES, THEMES, themeById } from '../model/themes'
import { getCurrentLayout } from '../layout/current'
import { MARKER_GROUPS, MarkerIcon, STICKERS, StickerArt } from '../markers/markers'
import { Caption, ColorButton, Row, Section, Segmented, Select, Toggle } from './controls'
import { PaletteStrip, STRUCTURES, ThemeThumb } from './thumbs'
import { LayoutGallery } from './LayoutGallery'
import { getPitchScreen, listScreens, setPitchScreen } from '../services/fullscreen'
import { LayoutPreview } from './LayoutPreview'
import { currentPreset } from '../model/presets'

const SHAPES: { value: ShapeId; label: React.ReactNode; title: string }[] = [
  { value: 'rounded', label: <Square size={14} className="rounded" />, title: 'Rounded rectangle' },
  { value: 'rect', label: <RectangleHorizontal size={15} />, title: 'Rectangle' },
  { value: 'pill', label: <span className="block h-[11px] w-[18px] rounded-full border-[1.6px] border-current" />, title: 'Pill' },
  { value: 'underline', label: <Minus size={16} />, title: 'Underline only' },
  { value: 'diamond', label: <Diamond size={14} />, title: 'Diamond' },
]

const CONNECTORS: { value: ConnectorId; label: string }[] = [
  { value: 'curve', label: 'Curved' },
  { value: 'elbow', label: 'Elbow' },
  { value: 'straight', label: 'Straight' },
  { value: 'brace', label: 'Brace' },
]

const pl = (d: string) => (
  <svg width="20" height="14" viewBox="0 0 20 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
)
type PitchLayout = NonNullable<PitchSettings['layout']>
const PITCH_LAYOUTS: { value: PitchLayout; label: React.ReactNode; title: string }[] = [
  { value: 'brace', label: pl('M5 1 Q3 1 3 3 V5.5 Q3 7 1.5 7 Q3 7 3 8.5 V11 Q3 13 5 13 M8 2 H19 M8 7 H19 M8 12 H19'), title: 'Brace' },
  { value: 'list', label: pl('M2 2 H3 M2 7 H3 M2 12 H3 M6 2 H18 M6 7 H18 M6 12 H18'), title: 'List' },
  { value: 'indent', label: pl('M2 1 V12 M2 4 H5 M2 8 H5 M2 12 H5 M8 4 H18 M8 8 H18 M8 12 H18 M2 1 H12'), title: 'Indented' },
  { value: 'branch', label: pl('M2 7 H6 M6 7 Q9 7 9 2 H18 M6 7 H18 M6 7 Q9 7 9 12 H18'), title: 'Branch' },
  { value: 'spine', label: pl('M1 7 H19 M6 7 V2 M6 2 H10 M13 7 V12 M13 12 H17'), title: 'Spine' },
]

const LINE_WIDTHS: { value: LineWidthId; label: string }[] = [
  { value: 'thin', label: 'Thin' },
  { value: 'default', label: 'Default' },
  { value: 'thick', label: 'Thick' },
]

// ---------------- Style tab ----------------
function StyleTab() {
  const sheet = useStore((s) => activeSheet(s.file))
  const selectedIds = useStore((s) => s.selectedIds)
  const extraSel = useStore((s) => s.extraSel)
  const st = useStore.getState
  const ids = selectedIds.filter((id) => sheet.nodes[id])

  if (extraSel?.kind === 'rel') {
    const r = sheet.relationships.find((x) => x.id === extraSel.id)
    if (!r) return null
    return (
      <Section title="Relationship">
        <Caption>
          {sheet.nodes[r.from]?.text} → {sheet.nodes[r.to]?.text}
        </Caption>
        <input
          className="h-7 w-full rounded-md border border-ui-border bg-ui-field px-2 text-[13px] text-ui-text outline-none focus:border-accent"
          placeholder="Label"
          value={r.label ?? ''}
          onChange={(e) => st().updateRelationship(r.id, { label: e.target.value })}
        />
        <Caption>Drag the line, or its two round handles, to bend it out of the way. Its ends stay attached.</Caption>
        <button
          className="flex h-7 w-full items-center justify-center rounded-md border border-ui-border text-[13px] text-ui-muted hover:bg-ui-hover disabled:opacity-40"
          disabled={!r.c1 && !r.c2}
          onClick={() => st().updateRelationship(r.id, { c1: undefined, c2: undefined })}
          data-testid="reset-curve"
        >
          Reset curve
        </button>
        <button
          className="flex h-7 w-full items-center justify-center gap-1.5 rounded-md border border-ui-border text-[13px] text-ui-muted hover:bg-ui-hover"
          onClick={() => st().deleteRelationship(r.id)}
        >
          <Trash2 size={13} /> Delete relationship
        </button>
      </Section>
    )
  }
  if (extraSel?.kind === 'summary') {
    const sm = sheet.summaries.find((x) => x.id === extraSel.id)
    if (!sm) return null
    return (
      <Section title="Summary">
        <input
          className="h-7 w-full rounded-md border border-ui-border bg-ui-field px-2 text-[13px] text-ui-text outline-none focus:border-accent"
          value={sm.text}
          onChange={(e) => st().updateSummary(sm.id, { text: e.target.value })}
        />
        <button
          className="flex h-7 w-full items-center justify-center gap-1.5 rounded-md border border-ui-border text-[13px] text-ui-muted hover:bg-ui-hover"
          onClick={() => st().deleteSummary(sm.id)}
        >
          <Trash2 size={13} /> Delete summary
        </button>
      </Section>
    )
  }

  if (!ids.length) {
    return (
      <div className="px-5 py-10 text-center text-[13px] leading-relaxed text-ui-muted">
        Select a topic to change its shape, colours and text.
        <div className="mt-3 text-2xs text-ui-subtle">Map-wide settings live in the Map tab.</div>
      </div>
    )
  }

  const node = sheet.nodes[ids[0]]
  const style = node.style ?? {}
  const box = getCurrentLayout()?.boxes[node.id]
  const isRoot = !node.parentId
  const up = (patch: Parameters<ReturnType<typeof st>['updateStyle']>[1], key?: string) => st().updateStyle(ids, patch, key)

  return (
    <>
      <div className="border-b border-ui-border px-4 py-3.5">
        <div className="flex items-center justify-center rounded-xl bg-ui-segment px-3 py-3">
          <div
            className="max-w-full truncate px-4 py-2 text-[15px]"
            style={{
              background: box?.fill === 'transparent' ? 'transparent' : box?.fill,
              color: box?.textColor,
              border: box && box.borderWidth ? `${box.shape === 'underline' ? 0 : 1.5}px solid ${box.border}` : undefined,
              borderBottom: box?.shape === 'underline' ? `2px solid ${box.border}` : undefined,
              borderRadius: box?.shape === 'pill' ? 999 : box?.shape === 'rect' ? 3 : 6,
              fontWeight: box?.fontWeight,
              fontStyle: box?.italic ? 'italic' : undefined,
              fontFamily: box?.fontFamily,
            }}
          >
            {isRoot ? 'Central Topic' : box?.depth === 1 ? 'Main Topic' : 'Subtopic'}
            {ids.length > 1 ? ` ×${ids.length}` : ''}
          </div>
        </div>
      </div>

      <Section
        title="Shape"
        right={
          <button title="Reset style" className="flex items-center gap-1 text-2xs text-ui-subtle hover:text-ui-text" onClick={() => st().resetStyle(ids)}>
            <RotateCcw size={11} /> Reset
          </button>
        }
      >
        <Segmented value={box?.shape ?? style.shape} options={SHAPES} onChange={(v) => up({ shape: v })} />
        <Row label="Fill">
          <ColorButton
            wide
            value={box?.fill}
            allowNone
            onChange={(c, live) => up({ fill: c }, live ? 'fill' : undefined)}
            onReset={() => up({ fill: undefined })}
          />
        </Row>
        <Row label="Border">
          <ColorButton
            wide
            value={box?.borderWidth ? box.border : 'transparent'}
            allowNone
            onChange={(c, live) => up({ border: c }, live ? 'border' : undefined)}
            onReset={() => up({ border: undefined })}
          />
        </Row>
        <Row label="Length">
          <label className="flex h-7 w-[84px] items-center rounded-md border border-ui-border bg-ui-field pr-2 text-[12px] focus-within:border-accent">
            <input
              type="number"
              min={60}
              max={900}
              className="w-full min-w-0 bg-transparent pl-2 text-[13px] text-ui-text outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
              placeholder={box ? String(Math.round(box.w)) : 'Auto'}
              value={style.width ?? ''}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10)
                up({ width: Number.isFinite(v) ? Math.max(60, Math.min(900, v)) : undefined }, 'width')
              }}
              data-testid="length-input"
            />
            <span className="text-2xs text-ui-subtle">PX</span>
          </label>
          <button
            className="h-7 rounded-md border border-ui-border bg-ui-field px-2.5 text-[12px] text-ui-muted hover:text-ui-text disabled:opacity-50"
            disabled={!style.width}
            title="Fit the topic to its text"
            onClick={() => up({ width: undefined })}
          >
            Fit
          </button>
        </Row>
        <Caption>Or drag the handle on a selected topic’s right edge.</Caption>
      </Section>

      <Section title="Text">
        <div className="flex gap-1.5">
          <Select
            className="flex-1"
            value={box?.fontSize ?? 14}
            options={[10, 11, 12, 13, 14, 15, 16, 17, 18, 20, 22, 24, 26, 28, 32, 36, 42, 48].map((n) => ({ value: n, label: `${n}` }))}
            onChange={(v) => up({ fontSize: v })}
          />
          <ColorButton value={box?.textColor} onChange={(c, live) => up({ textColor: c }, live ? 'text' : undefined)} onReset={() => up({ textColor: undefined })} title="Text colour" />
        </div>
        <div className="flex gap-1.5">
          {(
            [
              ['bold', Bold, 'Bold', (box?.fontWeight ?? 400) >= 600],
              ['italic', Italic, 'Italic', !!style.italic],
              ['strike', Strikethrough, 'Strikethrough', !!style.strike],
              ['underline', Underline, 'Underline', !!style.underline],
            ] as const
          ).map(([k, Icon, title, on]) => (
            <button
              key={k}
              title={title}
              onClick={() => up({ [k]: !on })}
              className={`flex h-7 flex-1 items-center justify-center rounded-md border ${on ? 'border-accent bg-accent/15 text-accent' : 'border-ui-border bg-ui-field text-ui-muted hover:text-ui-text'}`}
            >
              <Icon size={14} />
            </button>
          ))}
        </div>
        <Segmented
          value={style.align ?? box?.align}
          options={[
            { value: 'left', label: <AlignLeft size={14} />, title: 'Align left' },
            { value: 'center', label: <AlignCenter size={14} />, title: 'Center' },
            { value: 'right', label: <AlignRight size={14} />, title: 'Align right' },
          ]}
          onChange={(v) => up({ align: v })}
        />
      </Section>

      <Section title="Structure">
        <Caption>Layout for this topic’s sub-branches</Caption>
        <Select<'inherit' | BranchLayout>
          className="w-full"
          value={node.layout ?? 'inherit'}
          options={[
            { value: 'inherit', label: 'Follow map structure' },
            { value: 'logic-right', label: 'Logic chart → right' },
            { value: 'logic-left', label: 'Logic chart ← left' },
            { value: 'tree', label: 'Tree chart ↓ down' },
          ]}
          onChange={(v) => st().setBranchLayout(ids, v === 'inherit' ? undefined : v)}
        />
      </Section>

      <Section title="Branch">
        <Row label="Line">
          <Select<'map' | ConnectorId>
            value={style.connector ?? 'map'}
            options={[{ value: 'map', label: 'Map default' }, ...CONNECTORS]}
            onChange={(v) => up({ connector: v === 'map' ? undefined : v })}
          />
        </Row>
        <Row label="Width">
          <Select<'map' | LineWidthId>
            value={style.lineWidth ?? 'map'}
            options={[{ value: 'map', label: 'Map default' }, ...LINE_WIDTHS]}
            onChange={(v) => up({ lineWidth: v === 'map' ? undefined : v })}
          />
        </Row>
        <Row label="Branch colour">
          <ColorButton
            wide
            value={box?.branchColor}
            onChange={(c, live) => up({ branchColor: c }, live ? 'branch' : undefined)}
            onReset={() => up({ branchColor: undefined })}
          />
        </Row>
        <Caption>Sub-topics inherit this colour unless they override it.</Caption>
      </Section>
    </>
  )
}

// ---------------- Pitch tab ----------------
const PITCH_LOOKS = [
  { id: 'noir', label: 'Noir', hint: 'Black stage, white type, like a keynote', bg: '#000', ink: '#fff' },
  { id: 'paper', label: 'Paper', hint: 'Warm paper, serif headings, a touch of branch colour', bg: '#F4EFE6', ink: '#1E1B17' },
  { id: 'colour', label: 'Colour', hint: "Each topic fills the stage with its branch's colour", bg: '', ink: '#fff' },
] as const
/** Only when a second display is plugged in: choose where Pitch presents. */
function ScreenPicker() {
  const [screens, setScreens] = useState<{ name: string; current: boolean }[]>([])
  const [pick, setPick] = useState(getPitchScreen() ?? '')
  useEffect(() => {
    let live = true
    const load = () => listScreens().then((l) => live && setScreens(l))
    load()
    // displays come and go; look again when the window regains focus
    window.addEventListener('focus', load)
    return () => {
      live = false
      window.removeEventListener('focus', load)
    }
  }, [])
  if (screens.length < 2) return null
  return (
    <div className="mt-2 flex items-center justify-between gap-2" data-testid="pitch-screen">
      <span className="text-[12px] text-ui-muted">Present on</span>
      <Select
        value={pick}
        options={[{ value: '', label: 'This screen' }, ...screens.filter((x) => !x.current).map((x) => ({ value: x.name, label: x.name }))]}
        onChange={(v) => {
          setPick(v)
          setPitchScreen(v || null)
        }}
      />
    </div>
  )
}

function PitchTab() {
  const sheet = useStore((s) => activeSheet(s.file))
  const p = sheet.settings.pitch
  const theme = themeById(sheet.settings.themeId)
  const set = (patch: Partial<typeof p>) => useStore.getState().updateSettings({ pitch: { ...p, ...patch } })
  const root = sheet.nodes[sheet.rootId]
  const first = root.children[0] ? sheet.nodes[root.children[0]] : null
  return (
    <>
      <div className="border-b border-ui-border px-4 py-3.5">
        <div className="mb-2.5 text-[13px] font-semibold">Display in Pitch Mode</div>
        <div className="grid grid-cols-3 gap-2">
          {PITCH_LOOKS.map((l) => {
            const on = (p.theme ?? 'noir') === l.id
            return (
              <button key={l.id} title={l.hint} onClick={() => set({ theme: l.id })} className="flex flex-col items-center gap-1">
                <div
                  className={`flex aspect-video w-full flex-col justify-center overflow-hidden rounded-md px-1.5 text-left ${on ? 'ring-2 ring-accent ring-offset-1 ring-offset-ui-panel' : 'ring-1 ring-ui-border'}`}
                  style={{ background: l.id === 'colour' ? (PALETTES.find((x) => x.id === sheet.settings.paletteId)?.colors[0] ?? theme.accent) : l.bg, color: l.id === 'colour' ? '#fff' : l.ink }}
                >
                  {l.id === 'paper' && <div className="mb-auto h-[2px] w-full" style={{ background: theme.accent }} />}
                  <div className="truncate text-[8px] font-bold" style={{ fontFamily: l.id === 'paper' ? FONTS.serif.css : undefined }}>{first?.text ?? root.text}</div>
                  <div className="mt-0.5 flex items-center gap-0.5 text-[5px] opacity-80">
                    <span className="h-1 w-1 rounded-full" style={{ background: l.id === 'colour' ? '#fff' : theme.accent }} />
                    <span className="truncate">{first?.children[0] ? sheet.nodes[first.children[0]].text : 'Subtopic'}</span>
                  </div>
                  {l.id === 'paper' && <div className="mt-auto" />}
                </div>
                <span className={`text-[11.5px] ${on ? 'font-semibold text-ui-text' : 'text-ui-muted'}`}>{l.label}</span>
              </button>
            )
          })}
        </div>
        <button
          className="mt-3 flex h-8 w-full items-center justify-center gap-1.5 rounded-md bg-accent text-[13px] font-semibold text-white hover:bg-accent-strong"
          onClick={() => useStore.getState().setUI({ pitchOpen: true })}
        >
          <Play size={13} fill="currentColor" /> Start Pitch
        </button>
        <ScreenPicker />
      </div>
      <Section title="Slides">
        <Row label="Aspect Ratio">
          <Select value={p.aspect} options={[{ value: 'auto', label: 'Auto' }, { value: '16:9', label: '16:9' }, { value: '4:3', label: '4:3' }]} onChange={(v) => set({ aspect: v })} />
        </Row>
        <Row label="Topic as a Slide">
          <Select
            value={p.topicSlides}
            options={[{ value: 'auto', label: 'Auto' }, { value: 'main', label: 'Main topics' }, { value: 'all', label: 'Every branch' }]}
            onChange={(v) => set({ topicSlides: v })}
          />
        </Row>
        <div>
          <Caption>Delivery</Caption>
          <Select
            className="mt-1 w-full"
            value={p.delivery}
            options={[
              { value: 'one', label: 'One by one – drill into each topic' },
              { value: 'breadth', label: 'One by one – then drill in' },
              { value: 'all', label: 'A topic and all its subtopics' },
            ]}
            onChange={(v) => set({ delivery: v })}
          />
        </div>
        <div>
          <Caption>Layout{!p.layout || p.layout === 'auto' ? ' · Auto' : ''}</Caption>
          <div className="mt-1" data-testid="pitch-layout">
            <Segmented
              value={p.layout ?? 'auto'}
              options={PITCH_LAYOUTS}
              onChange={(v) => set({ layout: v === p.layout ? 'auto' : v })}
            />
          </div>
        </div>
        <div>
          <Caption>Alignment</Caption>
          <div className="mt-1">
            <Segmented
              value={p.align}
              options={[
                { value: 'left', label: <AlignLeft size={14} />, title: 'Left' },
                { value: 'center', label: <AlignCenter size={14} />, title: 'Center' },
                { value: 'right', label: <AlignRight size={14} />, title: 'Right' },
              ]}
              onChange={(v) => set({ align: v })}
            />
          </div>
        </div>
        <Caption>In Pitch mode use ← → or Space to move, Esc to leave.</Caption>
      </Section>
    </>
  )
}

// ---------------- Map tab ----------------
function MapTab({ openPicker }: { openPicker: (k: 'structure' | 'palette') => void }) {
  const sheet = useStore((s) => activeSheet(s.file))
  const appearance = useStore((s) => s.appearance)
  const s = sheet.settings
  const st = useStore.getState
  const theme = themeById(s.themeId)
  const structure = STRUCTURES.find((x) => x.id === s.structure)!
  const palette = PALETTES.find((p) => p.id === s.paletteId) ?? PALETTES[0]
  const set = (patch: Partial<typeof s>, key?: string) => st().updateSettings(patch, key)
  return (
    <>
      <div className="border-b border-ui-border px-4 py-3.5">
        <button
          className="flex w-full items-center gap-3 rounded-xl border border-ui-border bg-ui-segment p-2 text-left hover:border-accent/60"
          onClick={() => openPicker('structure')}
          data-picker-toggle
          data-testid="structure-button"
        >
          <span className="flex h-[42px] w-[78px] shrink-0 items-center justify-center overflow-hidden rounded-md p-1" style={{ background: s.background ?? theme.canvas }}>
            <LayoutPreview structure={s.structure} connector={s.connector} look={s.look ?? 'theme'} base={s} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-medium text-ui-text">{structure.name}</span>
            <span className="block truncate text-2xs text-ui-subtle">{currentPreset(s) ? `${currentPreset(s)!.name} · ${structure.hint}` : structure.hint}</span>
          </span>
          <ChevronDown size={14} className="text-ui-subtle" />
        </button>
      </div>

      <div className="border-b border-ui-border px-4 py-3.5">
        <Caption>Color Theme</Caption>
        <div className="mt-1.5 flex gap-1.5">
          <button
            className="flex h-8 flex-1 items-center gap-2 rounded-md border border-ui-border bg-ui-field px-2 hover:border-accent/60"
            onClick={() => openPicker('palette')}
            data-picker-toggle
          >
            <PaletteStrip id={palette.id} className="h-3.5 w-14" />
            <span className="flex-1 text-left text-[13px] text-ui-text">{palette.name}</span>
            <ChevronDown size={12} className="text-ui-subtle" />
          </button>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {THEMES.map((t) => (
            <button
              key={t.id}
              title={t.name}
              onClick={() => st().applyTheme(t.id)}
              className={`overflow-hidden rounded-md border-2 ${s.themeId === t.id ? 'border-accent' : 'border-ui-border hover:border-ui-subtle'}`}
            >
              <ThemeThumb theme={t} w={72} h={44} />
            </button>
          ))}
        </div>
        <div className="mt-1.5 text-2xs text-ui-subtle">{theme.name}</div>
      </div>

      <Section title="Background">
        <Row label="Color">
          <ColorButton wide value={s.background ?? theme.canvas} onChange={(c, live) => set({ background: c }, live ? 'bg' : undefined)} onReset={() => set({ background: undefined })} />
        </Row>
        <Row label="Dot Grid">
          <Toggle checked={s.dotGrid} onChange={(v) => set({ dotGrid: v })} label="Dot grid" />
        </Row>
      </Section>

      <Section title="Branches">
        <div>
          <Caption>Global Font</Caption>
          <Select<FontId>
            className="mt-1 w-full"
            value={s.font}
            options={(Object.keys(FONTS) as FontId[]).map((f) => ({ value: f, label: FONTS[f].label }))}
            onChange={(v) => set({ font: v })}
          />
        </div>
        <div>
          <Caption>Branch Line Width</Caption>
          <Select<LineWidthId> className="mt-1 w-full" value={s.lineWidth} options={LINE_WIDTHS} onChange={(v) => set({ lineWidth: v })} />
        </div>
        <div>
          <Caption>Connector</Caption>
          <div className="mt-1">
            <Segmented<ConnectorId> value={s.connector} options={CONNECTORS} onChange={(v) => set({ connector: v })} size="sm" />
          </div>
        </div>
        <Row label="Rainbow Branch">
          <Toggle checked={s.rainbow} onChange={(v) => set({ rainbow: v })} label="Rainbow branches" />
        </Row>
      </Section>

      <Section title="Map Style">
        <Row label="Balance Map" disabled={s.structure !== 'mindmap'}>
          <Toggle checked={s.balanced} disabled={s.structure !== 'mindmap'} onChange={(v) => set({ balanced: v })} label="Balance map" />
        </Row>
        <Row label="Compact Map">
          <Toggle checked={s.compact} onChange={(v) => set({ compact: v })} label="Compact map" />
        </Row>
        <Row label="Free Positioning">
          <Toggle checked={!!s.freeLayout} onChange={(v) => set({ freeLayout: v })} label="Free positioning" />
        </Row>
        {s.freeLayout && (
          <p className="-mt-1 text-[11.5px] leading-snug text-ui-muted">
            Drag topics anywhere. Drop one onto another topic to move it into that branch.{' '}
            <button className="text-[#2F80ED] hover:underline" data-testid="reset-positions" onClick={() => st().resetPositions()}>
              Reset all positions
            </button>
          </p>
        )}
        <Row label="Relationship follows topic colour">
          <Toggle checked={s.relFollowTopic} onChange={(v) => set({ relFollowTopic: v })} label="Relationship colour" />
        </Row>
        <div className="flex gap-1.5 pt-1">
          <button className="h-7 flex-1 rounded-md border border-ui-border text-[12px] text-ui-muted hover:bg-ui-hover" onClick={() => st().setCollapsedAll(false)}>
            Expand all
          </button>
          <button className="h-7 flex-1 rounded-md border border-ui-border text-[12px] text-ui-muted hover:bg-ui-hover" onClick={() => st().setCollapsedAll(true)}>
            Collapse all
          </button>
        </div>
      </Section>

      <Section title="Appearance">
        <Segmented
          value={appearance}
          options={[
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
          onChange={(v) => st().setAppearance(v)}
        />
        <Caption>Switches the app and the map together, so the map background always matches.</Caption>
      </Section>

    </>
  )
}

// ---------------- Markers & stickers ----------------
function MarkersPanel() {
  const tab = useStore((s) => s.markerTab)
  const sheet = useStore((s) => activeSheet(s.file))
  const selectedIds = useStore((s) => s.selectedIds)
  const ids = selectedIds.filter((id) => sheet.nodes[id])
  const current = new Set(ids.length ? sheet.nodes[ids[0]].markers ?? [] : [])
  const sticker = ids.length ? sheet.nodes[ids[0]].sticker : undefined
  const st = useStore.getState
  return (
    <>
      <div className="border-b border-ui-border px-4 py-2.5 text-center text-2xs text-ui-subtle">
        {ids.length ? `Applies to ${ids.length > 1 ? `${ids.length} topics` : `“${sheet.nodes[ids[0]].text.slice(0, 28)}”`}` : 'Select a topic to add markers'}
      </div>
      {tab === 'marker' ? (
        MARKER_GROUPS.map((g) => (
          <Section key={g.id} title={g.name}>
            <div className="grid grid-cols-7 gap-1.5">
              {g.items.map((m) => (
                <button
                  key={m.id}
                  title={m.id}
                  onClick={() => st().toggleMarker(ids, m.id)}
                  className={`flex h-7 w-7 items-center justify-center rounded-full transition-transform hover:scale-110 ${current.has(m.id) ? 'ring-2 ring-accent ring-offset-1 ring-offset-ui-panel' : ''}`}
                >
                  <MarkerIcon id={m.id} size={20} />
                </button>
              ))}
            </div>
          </Section>
        ))
      ) : (
        <div className="px-4 py-3.5">
          <div className="grid grid-cols-4 gap-2.5">
            {STICKERS.map((s) => (
              <button
                key={s.id}
                title={s.name}
                onClick={() => st().setSticker(ids, s.id)}
                className={`flex aspect-square items-center justify-center rounded-xl border hover:bg-ui-hover ${sticker === s.id ? 'border-accent bg-accent/10' : 'border-transparent'}`}
              >
                <StickerArt id={s.id} size={38} />
              </button>
            ))}
          </div>
          {sticker && (
            <button className="mt-3 h-7 w-full rounded-md border border-ui-border text-[12px] text-ui-muted hover:bg-ui-hover" onClick={() => st().setSticker(ids, undefined)}>
              Remove sticker
            </button>
          )}
        </div>
      )}
    </>
  )
}

// ---------------- pickers (float to the left of the panel) ----------------
function StructurePicker({ onClose }: { onClose: () => void }) {
  const settings = useStore((s) => activeSheet(s.file).settings)
  const theme = themeById(settings.themeId)
  return (
    <div className="pop-in scroll-thin absolute right-[calc(100%+8px)] top-14 z-40 max-h-[calc(100%-80px)] w-[392px] overflow-y-auto rounded-2xl border border-ui-border bg-ui-elevated/95 p-4 shadow-ui backdrop-blur" data-testid="structure-picker">
      <LayoutGallery
        base={{ ...settings, background: settings.background ?? theme.canvas }}
        selectedId={currentPreset(settings)?.id}
        onPick={(p) => {
          useStore.getState().applyPreset(p)
          onClose()
        }}
      />
    </div>
  )
}

function PalettePicker({ onClose }: { onClose: () => void }) {
  const [group, setGroup] = useState<'colorful' | 'classic'>('colorful')
  const paletteId = useStore((s) => activeSheet(s.file).settings.paletteId)
  return (
    <div className="pop-in absolute right-[calc(100%+8px)] top-40 z-40 w-[300px] rounded-2xl border border-ui-border bg-ui-elevated/95 p-3 shadow-ui backdrop-blur">
      <div className="mb-3 flex gap-1">
        {(['colorful', 'classic'] as const).map((g) => (
          <button
            key={g}
            onClick={() => setGroup(g)}
            className={`rounded-md px-2.5 py-1 text-[12.5px] capitalize ${group === g ? 'bg-ui-active font-semibold text-ui-text shadow-sm' : 'text-ui-muted'}`}
          >
            {g}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-3">
        {PALETTES.filter((p) => p.group === group).map((p) => (
          <button
            key={p.id}
            onClick={() => {
              useStore.getState().updateSettings({ paletteId: p.id, rainbow: true })
              onClose()
            }}
            className={`rounded-lg p-1.5 text-left hover:bg-ui-hover ${paletteId === p.id ? 'bg-ui-hover ring-1 ring-accent' : ''}`}
          >
            <div className="mb-1 text-2xs text-ui-muted">{p.name}</div>
            <PaletteStrip id={p.id} className="h-5" />
          </button>
        ))}
      </div>
    </div>
  )
}

// ---------------- the panel ----------------
export function Inspector() {
  const panel = useStore((s) => s.panel)
  const tab = useStore((s) => s.inspectorTab)
  const markerTab = useStore((s) => s.markerTab)
  const setUI = useStore((s) => s.setUI)
  const [picker, setPicker] = useState<'structure' | 'palette' | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const pickerRef = useRef<HTMLDivElement>(null)

  // Any click outside the open picker closes it (its own opener button toggles it instead).
  useEffect(() => {
    if (!picker) return
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement
      if (pickerRef.current?.contains(t) || t.closest?.('[data-picker-toggle]')) return
      setPicker(null)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPicker(null)
    window.addEventListener('pointerdown', onDown, true)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('keydown', onKey)
    }
  }, [picker])
  useEffect(() => setPicker(null), [tab, panel])

  return (
    <aside ref={ref} className="relative flex w-inspector shrink-0 flex-col rounded-xl border border-ui-border bg-ui-panel" data-testid="inspector">
      <div className="border-b border-ui-border p-2.5">
        {panel === 'format' ? (
          <Segmented
            value={tab}
            options={[
              { value: 'style', label: 'Style' },
              { value: 'pitch', label: 'Pitch' },
              { value: 'map', label: 'Map' },
            ]}
            onChange={(v) => setUI({ inspectorTab: v })}
          />
        ) : (
          <Segmented
            value={markerTab}
            options={[
              { value: 'marker', label: 'Marker' },
              { value: 'sticker', label: 'Sticker' },
            ]}
            onChange={(v) => setUI({ markerTab: v })}
          />
        )}
      </div>
      <div className="scroll-thin flex-1 overflow-y-auto">
        {panel === 'markers' ? (
          <MarkersPanel />
        ) : tab === 'style' ? (
          <StyleTab />
        ) : tab === 'pitch' ? (
          <PitchTab />
        ) : (
          <MapTab openPicker={(k) => setPicker(picker === k ? null : k)} />
        )}
      </div>
      <div ref={pickerRef} className="contents">
        {picker === 'structure' && <StructurePicker onClose={() => setPicker(null)} />}
        {picker === 'palette' && <PalettePicker onClose={() => setPicker(null)} />}
      </div>
    </aside>
  )
}
