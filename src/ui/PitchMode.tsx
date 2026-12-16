import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useStore, activeSheet } from '../store/store'
import { FONTS, paletteById, readableOn, themeById } from '../model/themes'
import type { PitchSettings, Sheet } from '../model/types'
import { MarkerIcon, StickerArt } from '../markers/markers'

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
    for (const k of kids) {
      steps.push({ kind: 'detail', heading: id, item: k, trail, color })
      if (depth < maxDepth && nodes[k].children.length) drill(k, [...trail, id], color, depth + 1)
    }
  }

  root.children.forEach((c, i) => {
    steps.push({ kind: 'overview', upTo: i })
    const color = nodes[c].style?.branchColor ?? (s.rainbow ? pal[i % pal.length] : theme.accent)
    if (nodes[c].children.length) {
      steps.push({ kind: 'focus', id: c, color })
      drill(c, [], color, 1)
    }
  })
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

export function PitchMode() {
  const sheet = useStore((s) => activeSheet(s.file))
  const setUI = useStore((s) => s.setUI)
  const steps = useMemo(() => buildSteps(sheet), [sheet])
  const [index, setIndex] = useState(0)
  const p = sheet.settings.pitch
  const themeIdx = (p.theme ?? 'noir') as PitchTheme
  const theme = themeById(sheet.settings.themeId)
  const nodes = sheet.nodes
  const root = nodes[sheet.rootId]
  const step = steps[Math.min(index, steps.length - 1)]
  const stepColor = step.kind === 'focus' || step.kind === 'detail' ? step.color : theme.accent
  const L = look(themeIdx, themeIdx === 'colour' && (step.kind === 'title' || step.kind === 'overview') ? '#1F2430' : stepColor, theme.accent)

  const go = (i: number) => setIndex(Math.max(0, Math.min(steps.length - 1, i)))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (e.key === 'Escape') setUI({ pitchOpen: false })
      else if (['ArrowRight', 'ArrowDown', ' ', 'Enter', 'PageDown'].includes(e.key)) setIndex((i) => Math.min(steps.length - 1, i + 1))
      else if (['ArrowLeft', 'ArrowUp', 'Backspace', 'PageUp'].includes(e.key)) setIndex((i) => Math.max(0, i - 1))
      else if (e.key === 'Home') setIndex(0)
      else if (e.key === 'End') setIndex(steps.length - 1)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [steps.length, setUI])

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
      case 'overview': {
        const kids = root.children
        const size = kids.length > 8 ? 1.9 : kids.length > 5 ? 2.4 : 3.1
        return (
          <div className="flex h-full items-center gap-[3cqw] px-[5cqw]">
            <div className="flex w-[34%] shrink-0 justify-center">
              <h1 data-pid={root.id} className="origin-top-left text-center leading-[1.1]" style={{ fontSize: `${fit(root.text, 4.4, 3.2)}cqw`, fontWeight: L.weight, fontFamily: L.font }}>
                {root.text}
              </h1>
            </div>
            {/* The brace hugs the list: every main topic has its place from the start, and appears in turn. */}
            <div className="flex min-w-0 flex-1 items-stretch">
              <svg viewBox="0 0 40 400" preserveAspectRatio="none" className="w-[2.2cqw] shrink-0 self-stretch" style={{ stroke: L.ink }} fill="none" strokeWidth={4} strokeLinecap="round">
                <path d="M36 4 C18 4 18 14 18 40 L18 170 C18 190 14 200 4 200 C14 200 18 210 18 230 L18 360 C18 386 18 396 36 396" vectorEffect="non-scaling-stroke" />
              </svg>
              <ul className="flex min-w-0 flex-1 flex-col justify-center gap-[1.1cqw] py-[0.6cqw] pl-[1.6cqw]">
                {kids.map((c, i) => (
                  <li
                    key={c}
                    data-pid={i <= step.upTo ? c : undefined}
                    className={`flex origin-top-left items-center gap-[0.8cqw] leading-tight transition-opacity duration-300 ${i > step.upTo ? 'invisible' : ''}`}
                    style={{ fontSize: `${size}cqw`, opacity: i === step.upTo ? 1 : 0.4, fontFamily: L.bodyFont }}
                  >
                    {themeIdx === 'paper' && <span className="h-[0.4em] w-[0.4em] shrink-0 rounded-full" style={{ background: nodes[c].style?.branchColor ?? paletteById(sheet.settings.paletteId).colors[i % 8] }} />}
                    <span className="line-clamp-1">
                      {marks(c, 22)}
                      {T(c)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )
      }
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
        // Every subtopic keeps its place: ones already covered stay (dimmed), the current one has the arrow,
        // the rest are waiting out of sight so nothing jumps as they arrive.
        const kids = nodes[step.heading].children
        const at = step.item ? kids.indexOf(step.item) : kids.length
        const size = kids.length > 7 ? 1.8 : kids.length > 4 ? 2.3 : 3
        return (
          <div className={`flex h-full flex-col px-[7.5cqw] pb-[3cqw] pt-[4.5cqw] ${justify}`}>
            <div className="h-[4.5cqw] shrink-0">
              {step.trail.length > 0 && (
                <div className="inline-block" style={{ fontFamily: L.bodyFont }}>
                  <div className="text-[1.45cqw] opacity-90">{step.trail.map(T).join('  ›  ')}</div>
                  <div className="mt-[0.5cqw] h-[0.25cqw] w-[3cqw] rounded-full" style={{ background: L.mark }} />
                </div>
              )}
            </div>
            <h1 data-pid={step.heading} className="line-clamp-2 shrink-0 origin-top-left leading-[1.08]" style={{ fontSize: `${fit(T(step.heading), kids.length > 4 ? 4.4 : 5.2, 3.4)}cqw`, fontWeight: L.weight, fontFamily: L.font }}>
              {marks(step.heading, 40)}
              {T(step.heading)}
            </h1>
            <ul className={`mt-[3.5cqw] flex min-h-0 w-full flex-col gap-[1.1cqw] ${justify}`}>
              {kids.map((k, i) => {
                const now = step.item ? i === at : true
                const seen = i < at
                return (
                  <li
                    key={k}
                    data-pid={now || seen ? k : undefined}
                    className={`relative max-w-[86%] origin-top-left leading-[1.25] transition-opacity duration-300 ${!now && !seen ? 'invisible' : ''}`}
                    style={{ fontSize: `${size}cqw`, opacity: now ? 1 : 0.38, fontWeight: now && step.item ? L.weight - 100 : 500, fontFamily: L.bodyFont }}
                  >
                    {now && step.item && p.align === 'left' && <Arrow color={L.mark} />}
                    <span className={now && step.item ? 'line-clamp-3' : 'line-clamp-1'}>
                      {marks(k, 24)}
                      {T(k)}
                      {nodes[k].children.length > 0 && <span className="ml-[0.6em] align-middle text-[0.55em] opacity-50">+{nodes[k].children.length}</span>}
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      }
    }
  })()

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-black" data-testid="pitch-mode">
      <div className="flex min-h-0 flex-1 items-center justify-center p-6" onClick={() => go(index + 1)}>
        <div
          ref={stage}
          className="relative w-full overflow-hidden rounded-lg"
          style={{
            containerType: 'inline-size',
            aspectRatio: p.aspect === 'auto' ? undefined : `${aspect}`,
            height: p.aspect === 'auto' ? '100%' : undefined,
            maxWidth: p.aspect === 'auto' ? undefined : `calc((100vh - 110px) * ${aspect})`,
            background: L.bg,
            color: L.ink,
            transition: 'background-color 500ms ease, color 500ms ease',
          }}
        >
          {themeIdx === 'paper' && <div className="absolute left-0 top-0 h-[0.5cqw] w-full transition-colors duration-500" style={{ background: stepColor }} />}
          {body}
        </div>
      </div>
      <div className="flex h-14 items-center gap-6 px-6 text-[13px] text-white/70">
        <button className="flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 hover:bg-white/10" onClick={() => setUI({ pitchOpen: false })}>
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
          <button className="rounded-md p-1.5 hover:bg-white/10" onClick={() => go(index + 1)}>
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
    </div>
  )
}
