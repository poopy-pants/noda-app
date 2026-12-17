import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useStore, activeSheet } from '../store/store'
import { FONTS, paletteById, readableOn, themeById } from '../model/themes'
import type { PitchSettings, Sheet } from '../model/types'

import { MarkerIcon, StickerArt } from '../markers/markers'
import { isTauri } from '../services/fileService'
import { getPitchScreen } from '../services/fullscreen'

/**
 * Pitch mode walks the map depth-first, one step per key press:
 *  1. the central topic on its own
 *  2. the overview: central topic, a brace, and the main topics appearing one at a time
 *  3. after a main topic appears, drill in: it fills the screen on its own,
 *  4. then becomes the heading while its subtopics come in one at a time. A subtopic that has
 *     children of its own grows up into the heading and the same happens one level deeper.
 * Shared text glides between steps (it scales and moves to its new place), so drilling in feels like one motion.
 */

export type PitchTheme = NonNullable<PitchSettings['theme']>

type Step =
  | { kind: 'title' }
  | { kind: 'overview'; upTo: number }
  | { kind: 'focus'; id: string; color: string }
  | { kind: 'detail'; heading: string; item: string | null; trail: string[]; color: string }
  | { kind: 'end' }

function buildSteps(sheet: Sheet): Step[] {
  const s = sheet.settings
  const p = s.pitch
  const pal = paletteById(s.paletteId).colors
  const theme = themeById(s.themeId)
  const nodes = sheet.nodes
  const root = nodes[sheet.rootId]
  const steps: Step[] = [{ kind: 'title' }]
  const maxDepth = p.topicSlides === 'main' ? 1 : Infinity

  const drill = (id: string, trail: string[], color: string, depth: number) => {
    const kids = nodes[id].children
    if (p.delivery === 'all') {
      steps.push({ kind: 'detail', heading: id, item: null, trail, color })
      if (depth < maxDepth) kids.forEach((k) => nodes[k].children.length && drill(k, [...trail, id], color, depth + 1))
      return
    }
    if (p.delivery === 'breadth') {
      // every subtopic first, then back to the top to open each one up in turn
      for (const k of kids) steps.push({ kind: 'detail', heading: id, item: k, trail, color })
      if (depth < maxDepth) kids.forEach((k) => nodes[k].children.length && drill(k, [...trail, id], color, depth + 1))
      return
    }
    for (const k of kids) {
      steps.push({ kind: 'detail', heading: id, item: k, trail, color })
      if (depth < maxDepth && nodes[k].children.length) drill(k, [...trail, id], color, depth + 1)
    }
  }

  const colorOf = (c: string, i: number) => nodes[c].style?.branchColor ?? (s.rainbow ? pal[i % pal.length] : theme.accent)
  const open = (c: string, i: number) => {
    if (!nodes[c].children.length) return
    steps.push({ kind: 'focus', id: c, color: colorOf(c, i) })
    drill(c, [], colorOf(c, i), 1)
  }
  if (p.delivery === 'breadth') {
    root.children.forEach((_, i) => steps.push({ kind: 'overview', upTo: i }))
    root.children.forEach(open)
  } else {
    root.children.forEach((c, i) => {
      steps.push({ kind: 'overview', upTo: i })
      open(c, i)
    })
  }
  steps.push({ kind: 'end' })
  return steps
}

/** The three looks. `bg`/`ink` may depend on the branch colour of the step being shown. */
function look(themeId: PitchTheme, color: string, accent: string) {
  switch (themeId) {
    case 'paper':
      return { bg: '#F4EFE6', ink: '#1E1B17', soft: '#1E1B1799', mark: color, font: FONTS.serif.css, bodyFont: FONTS.system.css, weight: 600 }
    case 'colour': {
      const bg = color || accent
      const ink = readableOn(bg, '#141414', '#FFFFFF')
      return { bg, ink, soft: `${ink}B3`, mark: ink, font: FONTS.system.css, bodyFont: FONTS.system.css, weight: 800 }
    }
    default:
      return { bg: '#000000', ink: '#FFFFFF', soft: '#FFFFFF99', mark: color, font: FONTS.system.css, bodyFont: FONTS.system.css, weight: 700 }
  }
}

/** Longer text gets a smaller size so a paragraph still fits. */
const fit = (text: string, big: number, small: number) => {
  const n = text.length
  return n < 40 ? big : n < 90 ? (big + small) / 2 : small
}

/** One slide, sized to fit whatever box it's put in. Used full screen, in the presenter view and on the audience screen. */
export function PitchStage({ sheet, steps, index, onClick, rounded = true }: { sheet: Sheet; steps: Step[]; index: number; onClick?: () => void; rounded?: boolean }) {
  const p = sheet.settings.pitch
  const themeIdx = (p.theme ?? 'noir') as PitchTheme
  const theme = themeById(sheet.settings.themeId)
  const nodes = sheet.nodes
  const root = nodes[sheet.rootId]
  const step = steps[Math.min(index, steps.length - 1)]
  const stepColor = step.kind === 'focus' || step.kind === 'detail' ? step.color : theme.accent
  const L = look(themeIdx, themeIdx === 'colour' && (step.kind === 'title' || step.kind === 'overview') ? '#1F2430' : stepColor, theme.accent)

  // ---- glide shared text from where it was on the last step to where it is now (FLIP) ----
  const stage = useRef<HTMLDivElement>(null)
  const last = useRef(new Map<string, { x: number; y: number; size: number }>())
  useLayoutEffect(() => {
    const el = stage.current
    if (!el) return
    const box = el.getBoundingClientRect()
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const now = new Map<string, { x: number; y: number; size: number }>()
    el.querySelectorAll<HTMLElement>('[data-pid]').forEach((n) => {
      const r = n.getBoundingClientRect()
      const size = parseFloat(getComputedStyle(n).fontSize) || 16
      const at = { x: r.left - box.left, y: r.top - box.top, size }
      now.set(n.dataset.pid!, at)
      if (reduce) return
      const was = last.current.get(n.dataset.pid!)
      if (was) {
        const s = was.size / size
        if (Math.abs(was.x - at.x) < 1 && Math.abs(was.y - at.y) < 1 && Math.abs(s - 1) < 0.01) return
        n.animate(
          [{ transform: `translate(${was.x - at.x}px, ${was.y - at.y}px) scale(${s})` }, { transform: 'none' }],
          { duration: 560, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        )
      } else {
        n.animate(
          [{ opacity: 0, transform: 'translateY(28px)' }, { opacity: 1, transform: 'none' }],
          { duration: 420, delay: 120, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' },
        )
      }
    })
    last.current = now
  }, [index, themeIdx])

  const aspect = p.aspect === '4:3' ? 4 / 3 : 16 / 9
  const justify = p.align === 'center' ? 'items-center text-center' : p.align === 'right' ? 'items-end text-right' : 'items-start text-left'
  const T = (id: string) => nodes[id]?.text || ' '
  const marks = (id: string, size: number) =>
    nodes[id]?.markers?.length ? (
      <span className="mr-[0.3em] inline-flex translate-y-[-0.08em] gap-[0.15em] align-middle">
        {nodes[id].markers!.map((m) => (
          <MarkerIcon key={m} id={m} size={size} />
        ))}
      </span>
    ) : null

  const Arrow = ({ color }: { color: string }) =>
    themeIdx === 'paper' ? (
      <span className="absolute left-[-1.1em] top-[0.45em] h-[0.4em] w-[0.4em] rounded-full" style={{ background: color }} />
    ) : (
      <svg viewBox="0 0 20 20" className="absolute left-[-2.4em] top-[0.18em] h-[0.9em] w-[0.9em]" style={{ fill: color }}>
        <path d="M0 2 L20 10 L0 18 Z" />
      </svg>
    )

  /**
   * A heading with its topics, in the chosen layout. Every topic keeps its place from the start:
   * ones already covered stay (dimmed), the current one is bright, the rest wait out of sight.
   */
  const layout = p.layout ?? 'auto'
  const group = (headId: string, kids: string[], at: number, allNow: boolean, trail: string[], overview: boolean) => {
    const mode = layout === 'auto' ? (overview ? 'brace' : 'list') : layout
    const n = kids.length
    const size = n > 8 ? 1.8 : n > 5 ? 2.3 : overview ? 3.1 : 3
    const state = (i: number) => (allNow ? 'now' : i === at ? 'now' : i < at ? 'seen' : 'wait')
    const pal = paletteById(sheet.settings.paletteId).colors
    const dot = (k: string, i: number) =>
      themeIdx === 'paper' && overview ? (
        <span className="mr-[0.5em] inline-block h-[0.4em] w-[0.4em] shrink-0 translate-y-[-0.1em] rounded-full align-middle" style={{ background: nodes[k].style?.branchColor ?? pal[i % pal.length] }} />
      ) : null
    const label = (k: string, i: number, clamp = true) => {
      const st = state(i)
      return (
        <span className={st === 'now' && !allNow && !overview ? 'line-clamp-3' : clamp ? 'line-clamp-1' : ''}>
          {dot(k, i)}
          {marks(k, 24)}
          {T(k)}
          {!overview && nodes[k].children.length > 0 && <span className="ml-[0.6em] align-middle text-[0.55em] opacity-50">+{nodes[k].children.length}</span>}
        </span>
      )
    }
    const itemStyle = (i: number): React.CSSProperties => {
      const st = state(i)
      return {
        fontSize: `${size}cqw`,
        opacity: st === 'now' ? 1 : 0.38,
        fontWeight: st === 'now' && !allNow && !overview ? L.weight - 100 : 500,
        fontFamily: L.bodyFont,
      }
    }
    const vis = (i: number) => (state(i) === 'wait' ? 'invisible' : '')
    const pid = (k: string, i: number) => (state(i) === 'wait' ? undefined : k)
    const heading = (big: number, center = false) => (
      <h1
        data-pid={headId}
        className={`line-clamp-3 shrink-0 origin-top-left leading-[1.08] ${center ? 'text-center' : ''}`}
        style={{ fontSize: `${fit(T(headId), big, Math.min(big, 3.2))}cqw`, fontWeight: L.weight, fontFamily: L.font }}
      >
        {marks(headId, 40)}
        {T(headId)}
      </h1>
    )
    const crumbs = trail.length > 0 && (
      <div className="absolute left-[7.5cqw] top-[3.2cqw]" style={{ fontFamily: L.bodyFont }}>
        <div className="text-[1.45cqw] opacity-90">{trail.map(T).join('  ›  ')}</div>
        <div className="mt-[0.5cqw] h-[0.25cqw] w-[3cqw] rounded-full" style={{ background: L.mark }} />
      </div>
    )
    const showArrow = (i: number) => state(i) === 'now' && !allNow && !overview && p.align === 'left'

    if (mode === 'list' || mode === 'indent') {
      return (
        <div className={`flex h-full flex-col px-[7.5cqw] pb-[3cqw] pt-[7.5cqw] ${mode === 'indent' ? 'items-start text-left' : justify}`}>
          {crumbs}
          {heading(n > 4 ? 4.4 : 5.2)}
          <ul className={`mt-[3.5cqw] flex min-h-0 w-full flex-col gap-[1.1cqw] ${mode === 'indent' ? 'ml-[1.2cqw] border-l-[0.25cqw] pl-[3cqw]' : justify}`} style={mode === 'indent' ? { borderColor: `${L.mark}` } : undefined}>
            {kids.map((k, i) => (
              <li key={k} data-pid={pid(k, i)} className={`relative max-w-[86%] origin-top-left leading-[1.25] transition-opacity duration-300 ${vis(i)}`} style={itemStyle(i)}>
                {mode === 'indent' && <span className="absolute left-[-3cqw] top-[0.62em] h-[0.25cqw] w-[2cqw]" style={{ background: L.mark }} />}
                {mode === 'list' && showArrow(i) && <Arrow color={L.mark} />}
                {label(k, i, false)}
              </li>
            ))}
          </ul>
        </div>
      )
    }

    if (mode === 'brace' || mode === 'branch') {
      return (
        <div className="flex h-full items-center gap-[2.5cqw] px-[5cqw]">
          {crumbs}
          <div className="flex w-[34%] shrink-0 justify-center">{heading(overview ? fit(T(headId), 4.4, 3.2) : 4, true)}</div>
          <div className="flex h-[70%] min-w-0 flex-1 items-stretch">
            {mode === 'brace' ? (
              <svg viewBox="0 0 40 400" preserveAspectRatio="none" className="w-[2.2cqw] shrink-0 self-stretch" style={{ stroke: L.ink }} fill="none" strokeWidth={4} strokeLinecap="round">
                <path d="M36 4 C18 4 18 14 18 40 L18 170 C18 190 14 200 4 200 C14 200 18 210 18 230 L18 360 C18 386 18 396 36 396" vectorEffect="non-scaling-stroke" />
              </svg>
            ) : (
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-[6cqw] shrink-0 self-stretch" fill="none" strokeLinecap="round">
                {kids.map((k, i) => {
                  const y = ((i + 0.5) / n) * 100
                  return (
                    <path
                      key={k}
                      d={`M0 50 C55 50 45 ${y} 100 ${y}`}
                      stroke={L.mark}
                      strokeWidth={3}
                      vectorEffect="non-scaling-stroke"
                      className="transition-opacity duration-300"
                      style={{ opacity: state(i) === 'wait' ? 0 : state(i) === 'now' ? 1 : 0.38 }}
                    />
                  )
                })}
              </svg>
            )}
            <ul className="flex min-w-0 flex-1 flex-col pl-[1.6cqw]">
              {kids.map((k, i) => (
                <li key={k} data-pid={pid(k, i)} className={`flex min-h-0 flex-1 origin-top-left items-center leading-tight transition-opacity duration-300 ${vis(i)}`} style={itemStyle(i)}>
                  {label(k, i)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )
    }

    // spine: topics alternate above and below a line running out from the heading
    return (
      <div className="relative flex h-full items-center px-[5cqw]">
        {crumbs}
        <div className="z-10 w-[24%] shrink-0 pr-[2cqw]">{heading(3.6)}</div>
        <div className="relative h-[64%] flex-1">
          <div className="absolute left-0 right-0 top-1/2 h-[0.3cqw] -translate-y-1/2 rounded-full" style={{ background: L.mark }} />
          <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${Math.max(1, Math.ceil(n / 2))}, minmax(0, 1fr))`, gridTemplateRows: '1fr 1fr' }}>
            {kids.map((k, i) => {
              const up = i % 2 === 0
              const col = Math.floor(i / 2) + 1
              return (
                <div
                  key={k}
                  className={`relative flex px-[0.8cqw] transition-opacity duration-300 ${up ? 'items-end pb-[3cqw]' : 'items-start pt-[3cqw]'} ${vis(i)}`}
                  style={{ gridColumn: col, gridRow: up ? 1 : 2, marginLeft: up ? 0 : '3cqw' }}
                >
                  <span className={`absolute left-[0.8cqw] w-[0.25cqw] ${up ? 'bottom-0 h-[2.4cqw]' : 'top-0 h-[2.4cqw]'}`} style={{ background: L.mark, opacity: state(i) === 'now' ? 1 : 0.38 }} />
                  <div data-pid={pid(k, i)} className="origin-top-left pl-[1cqw] leading-tight" style={{ ...itemStyle(i), fontSize: `${Math.min(size, 2.3)}cqw` }}>
                    {label(k, i, false)}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    )
  }

  const body = (() => {
    switch (step.kind) {
      case 'title':
        return (
          <div className="flex h-full flex-col items-center justify-center text-center">
            {root.sticker && <StickerArt id={root.sticker} size={72} />}
            <h1 data-pid={root.id} className="max-w-[90%] origin-top-left leading-[1.05]" style={{ fontSize: `${fit(root.text, 6.2, 4.2)}cqw`, fontWeight: L.weight, fontFamily: L.font }}>
              {root.text}
            </h1>
            {themeIdx !== 'noir' && <div className="mt-[2.5cqw] h-[0.35cqw] w-[8cqw] rounded-full" style={{ background: themeIdx === 'paper' ? theme.accent : L.ink }} />}
          </div>
        )
      case 'overview':
        return group(root.id, root.children, step.upTo, false, [], true)
      case 'end':
        return (
          <div className="flex h-full flex-col items-center justify-center bg-black text-center" data-testid="pitch-end">
            <div className="text-[3.4cqw] italic text-white/80" style={{ fontFamily: FONTS.serif.css }}>fin.</div>
          </div>
        )
      case 'focus':
        return (
          <div className="flex h-full flex-col items-center justify-center text-center">
            {nodes[step.id].sticker && <StickerArt id={nodes[step.id].sticker!} size={72} />}
            <h1 data-pid={step.id} className="max-w-[90%] origin-top-left leading-[1.05]" style={{ fontSize: `${fit(T(step.id), 6.6, 4.4)}cqw`, fontWeight: L.weight, fontFamily: L.font }}>
              {marks(step.id, 48)}
              {T(step.id)}
            </h1>
            {themeIdx === 'paper' && <div className="mt-[2.5cqw] h-[0.35cqw] w-[8cqw] rounded-full" style={{ background: step.color }} />}
          </div>
        )
      case 'detail': {
        const kids = nodes[step.heading].children
        return group(step.heading, kids, step.item ? kids.indexOf(step.item) : kids.length, !step.item, step.trail, false)
      }
    }
  })()

  return (
    <div className="flex h-full w-full items-center justify-center" style={{ containerType: 'size' }} onClick={onClick}>
      <div
        ref={stage}
        className={`relative overflow-hidden ${rounded ? 'rounded-lg' : ''}`}
        style={{
          containerType: 'inline-size',
          width: p.aspect === 'auto' ? '100cqw' : `min(100cqw, ${aspect * 100}cqh)`,
          height: p.aspect === 'auto' ? '100cqh' : undefined,
          aspectRatio: p.aspect === 'auto' ? undefined : `${aspect}`,
          background: L.bg,
          color: L.ink,
          transition: 'background-color 500ms ease, color 500ms ease',
        }}
      >
        {themeIdx === 'paper' && <div className="absolute left-0 top-0 h-[0.5cqw] w-full transition-colors duration-500" style={{ background: stepColor }} />}
        {body}
      </div>
    </div>
  )
}

/** What a step is about, in a few words, for the presenter's "next up". */
function stepLabel(sheet: Sheet, st: Step | undefined): string {
  if (!st) return 'The end'
  const T = (id: string) => sheet.nodes[id]?.text ?? ''
  switch (st.kind) {
    case 'title':
      return T(sheet.rootId)
    case 'overview':
      return T(sheet.nodes[sheet.rootId].children[st.upTo])
    case 'focus':
      return T(st.id)
    case 'detail':
      return st.item ? T(st.item) : T(st.heading)
    case 'end':
      return 'fin.'
  }
}

const KEYS_NEXT = ['ArrowRight', 'ArrowDown', ' ', 'Enter', 'PageDown']
const KEYS_BACK = ['ArrowLeft', 'ArrowUp', 'Backspace', 'PageUp']

/** Pitch in the main window: full screen here, or a presenter view when the slides go to another display. */
export function PitchMode() {
  const sheet = useStore((s) => activeSheet(s.file))
  const setUI = useStore((s) => s.setUI)
  const steps = useMemo(() => buildSteps(sheet), [sheet])
  const [index, setIndex] = useState(0)
  const [external] = useState(() => isTauri() && !!getPitchScreen())
  const exit = () => setUI({ pitchOpen: false })
  const go = (i: number) => setIndex(Math.max(0, Math.min(steps.length - 1, i)))

  // the same keys work here and on the audience screen
  const key = useRef((_k: string) => {})
  key.current = (k: string) => {
    if (k === 'Escape') exit()
    else if (KEYS_NEXT.includes(k)) {
      if (index >= steps.length - 1) exit()
      else go(index + 1)
    } else if (KEYS_BACK.includes(k)) go(index - 1)
    else if (k === 'Home') go(0)
    else if (k === 'End') go(steps.length - 1)
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopPropagation()
      key.current(e.key)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

  // ---- the audience window on the other display ----
  const live = useRef({ sheet, index })
  live.current = { sheet, index }
  useEffect(() => {
    if (!external) return
    let closed = false
    const offs: (() => void)[] = []
    ;(async () => {
      const { emitTo, listen } = await import('@tauri-apps/api/event')
      const send = () => void emitTo('pitch', 'pitch:state', live.current).catch(() => {})
      offs.push(await listen('pitch:ready', send))
      offs.push(await listen<string>('pitch:key', (e) => key.current(e.payload)))
      if (closed) return offs.forEach((f) => f())
      const w = await openAudienceWindow(getPitchScreen()!)
      // closing the slides window (⌘W) ends the pitch too
      if (w) offs.push(await w.once('tauri://destroyed', () => !closed && setUI({ pitchOpen: false })))
    })()
    return () => {
      closed = true
      offs.forEach((f) => f())
      void closeAudienceWindow()
    }
  }, [external])
  useEffect(() => {
    if (!external) return
    void import('@tauri-apps/api/event').then(({ emitTo }) => emitTo('pitch', 'pitch:state', { sheet, index }).catch(() => {}))
  }, [external, sheet, index])

  const bar = (
    <div className="flex h-14 shrink-0 items-center gap-6 px-6 text-[13px] text-white/70">
      <button className="flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 hover:bg-white/10" onClick={exit}>
        <X size={15} /> Exit (Esc)
      </button>
      <div
        className="relative h-1 flex-1 cursor-pointer rounded-full bg-white/20"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          go(Math.round(((e.clientX - r.left) / r.width) * (steps.length - 1)))
        }}
      >
        <div className="absolute inset-y-0 left-0 rounded-full bg-white transition-[width] duration-300" style={{ width: `${(index / Math.max(1, steps.length - 1)) * 100}%` }} />
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <button className="rounded-md p-1.5 hover:bg-white/10" onClick={() => go(index - 1)}>
          <ChevronLeft size={18} />
        </button>
        <span className="tabular-nums">
          {index + 1} / {steps.length}
        </span>
        <button className="rounded-md p-1.5 hover:bg-white/10" onClick={() => key.current('ArrowRight')}>
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  )

  if (external) return <PresenterView sheet={sheet} steps={steps} index={index} onNext={() => key.current('ArrowRight')} bar={bar} />

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-black" data-testid="pitch-mode">
      <div className="min-h-0 flex-1 p-6">
        <PitchStage sheet={sheet} steps={steps} index={index} onClick={() => key.current('ArrowRight')} />
      </div>
      {bar}
    </div>
  )
}

/** The presenter's own screen: this slide, what's next, and the time. */
function PresenterView({ sheet, steps, index, onNext, bar }: { sheet: Sheet; steps: Step[]; index: number; onNext: () => void; bar: React.ReactNode }) {
  const [start] = useState(() => Date.now())
  const [, tick] = useState(0)
  useEffect(() => {
    const t = window.setInterval(() => tick((n) => n + 1), 1000)
    return () => window.clearInterval(t)
  }, [])
  const secs = Math.floor((Date.now() - start) / 1000)
  const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`
  const next = steps[index + 1]
  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-[#111214] text-white" data-testid="pitch-mode" data-presenter>
      <div className="flex min-h-0 flex-1 gap-6 p-6">
        <div className="flex min-w-0 flex-[2] flex-col gap-2">
          <div className="text-[12px] font-semibold uppercase tracking-wider text-white/45">Now · on {getPitchScreen()}</div>
          <div className="min-h-0 flex-1">
            <PitchStage sheet={sheet} steps={steps} index={index} onClick={onNext} />
          </div>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="text-[12px] font-semibold uppercase tracking-wider text-white/45">Next</div>
          <div className="h-[38%] min-h-0 opacity-90">
            {next ? <PitchStage sheet={sheet} steps={steps} index={index + 1} /> : <div className="flex h-full items-center justify-center rounded-lg border border-white/10 text-white/40">That's the end</div>}
          </div>
          <div className="mt-2 line-clamp-2 text-[15px] text-white/80">{stepLabel(sheet, next)}</div>
          <div className="mt-auto">
            <div className="text-[12px] font-semibold uppercase tracking-wider text-white/45">Time</div>
            <div className="text-[44px] font-light tabular-nums leading-none" data-testid="pitch-clock">{clock}</div>
          </div>
        </div>
      </div>
      {bar}
    </div>
  )
}

/** The slides window on the other display. Runs in its own window, driven by the main one. */
export function AudienceApp() {
  const [state, setState] = useState<{ sheet: Sheet; index: number } | null>(null)
  const steps = useMemo(() => (state ? buildSteps(state.sheet) : []), [state?.sheet]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let off: (() => void) | null = null
    ;(async () => {
      const { listen, emitTo } = await import('@tauri-apps/api/event')
      off = await listen<{ sheet: Sheet; index: number }>('pitch:state', (e) => setState(e.payload))
      await emitTo('main', 'pitch:ready').catch(() => {})
    })()
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault()
      void import('@tauri-apps/api/event').then(({ emitTo }) => emitTo('main', 'pitch:key', e.key).catch(() => {}))
    }
    window.addEventListener('keydown', onKey)
    return () => {
      off?.()
      window.removeEventListener('keydown', onKey)
    }
  }, [])
  return (
    <div className="fixed inset-0 bg-black" data-testid="pitch-audience">
      {state && steps.length > 0 && (
        <PitchStage
          sheet={state.sheet}
          steps={steps}
          index={Math.min(state.index, steps.length - 1)}
          rounded={false}
          onClick={() => void import('@tauri-apps/api/event').then(({ emitTo }) => emitTo('main', 'pitch:key', 'ArrowRight'))}
        />
      )}
    </div>
  )
}

/** Open the slides window full screen on the named display. */
async function openAudienceWindow(screen: string) {
  const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow')
  const { availableMonitors } = await import('@tauri-apps/api/window')
  const old = await WebviewWindow.getByLabel('pitch')
  if (old) await old.close().catch(() => {})
  const mons = await availableMonitors().catch(() => [])
  const m = mons.find((x, i) => (x.name ?? `Screen ${i + 1}`) === screen)
  if (!m) return null
  const sf = m.scaleFactor || 1
  const w = new WebviewWindow('pitch', {
    url: 'index.html?pitch=audience',
    title: 'Noda – Pitch',
    x: m.position.x / sf,
    y: m.position.y / sf,
    width: m.size.width / sf,
    height: m.size.height / sf,
    decorations: false,
    focus: false,
    backgroundColor: '#000000',
  })
  await new Promise<void>((res) => {
    void w.once('tauri://created', () => res())
    void w.once('tauri://error', () => res())
  })
  await w.setFullscreen(true).catch(() => {})
  return w
}

async function closeAudienceWindow() {
  if (!isTauri()) return
  const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow')
  const w = await WebviewWindow.getByLabel('pitch')
  await w?.close().catch(() => {})
}
