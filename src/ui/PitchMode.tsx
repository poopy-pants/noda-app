import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useStore, activeSheet } from '../store/store'
import { FONTS, paletteById, readableOn, themeById } from '../model/themes'
import type { Sheet } from '../model/types'
import { MarkerIcon, StickerArt } from '../markers/markers'

interface Slide {
  id: string
  title: string
  color: string
  items: { id: string; text: string; sub: string[] }[]
  kicker?: string
}

function buildSlides(sheet: Sheet): Slide[] {
  const s = sheet.settings
  const pal = paletteById(s.paletteId).colors
  const theme = themeById(s.themeId)
  const root = sheet.nodes[sheet.rootId]
  const colorOf = (i: number) => (s.rainbow ? pal[i % pal.length] : theme.accent)
  const slides: Slide[] = [
    {
      id: root.id,
      title: root.text,
      color: theme.accent,
      items: root.children.map((c) => ({ id: c, text: sheet.nodes[c].text, sub: [] })),
    },
  ]
  const addBranch = (id: string, color: string, kicker: string, deep: boolean) => {
    const n = sheet.nodes[id]
    if (!n.children.length && s.pitch.topicSlides !== 'main') return
    slides.push({
      id,
      title: n.text,
      color: n.style?.branchColor ?? color,
      kicker,
      items: n.children.map((c) => ({
        id: c,
        text: sheet.nodes[c].text,
        sub: deep ? [] : sheet.nodes[c].children.map((g) => sheet.nodes[g].text),
      })),
    })
    if (deep) n.children.forEach((c) => addBranch(c, color, `${kicker} › ${n.text}`, true))
  }
  root.children.forEach((c, i) => addBranch(c, colorOf(i), root.text, s.pitch.topicSlides === 'all'))
  return slides
}

export function PitchMode() {
  const sheet = useStore((s) => activeSheet(s.file))
  const setUI = useStore((s) => s.setUI)
  const slides = useMemo(() => buildSlides(sheet), [sheet])
  const [index, setIndex] = useState(0)
  const [reveal, setReveal] = useState(0)
  const p = sheet.settings.pitch
  const theme = themeById(sheet.settings.themeId)
  const canvas = sheet.settings.background ?? theme.canvas
  const ink = readableOn(canvas, '#1F2430', '#F5F5F7')
  const slide = slides[Math.min(index, slides.length - 1)]
  const oneByOne = p.delivery === 'one'
  const shown = oneByOne ? reveal : slide.items.length

  useEffect(() => {
    const next = () => {
      if (oneByOne && reveal < slide.items.length) setReveal((r) => r + 1)
      else if (index < slides.length - 1) {
        setIndex((i) => i + 1)
        setReveal(0)
      }
    }
    const prev = () => {
      if (oneByOne && reveal > 0) setReveal((r) => r - 1)
      else if (index > 0) {
        setIndex((i) => i - 1)
        setReveal(oneByOne ? slides[index - 1].items.length : 0)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (e.key === 'Escape') setUI({ pitchOpen: false })
      else if (['ArrowRight', 'ArrowDown', ' ', 'Enter', 'PageDown'].includes(e.key)) next()
      else if (['ArrowLeft', 'ArrowUp', 'Backspace', 'PageUp'].includes(e.key)) prev()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [index, reveal, slide, slides, oneByOne, setUI])

  const aspect = p.aspect === '4:3' ? '4 / 3' : '16 / 9'
  const align = p.align === 'center' ? 'items-center text-center' : p.align === 'right' ? 'items-end text-right' : 'items-start text-left'
  const font = FONTS[sheet.settings.font]?.css
  const node = sheet.nodes[slide.id]

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-black" data-testid="pitch-mode">
      <div className="flex flex-1 items-center justify-center p-6" onClick={() => (index < slides.length - 1 || reveal < slide.items.length ? (oneByOne && reveal < slide.items.length ? setReveal(reveal + 1) : (setIndex(index + 1), setReveal(0))) : null)}>
        <div
          className={`relative flex max-h-full w-full flex-col justify-center overflow-hidden rounded-lg px-[7%] py-[5%] ${align}`}
          style={{ aspectRatio: p.aspect === 'auto' ? undefined : aspect, height: p.aspect === 'auto' ? '100%' : undefined, maxWidth: p.aspect === 'auto' ? undefined : `calc((100vh - 110px) * ${p.aspect === '4:3' ? 4 / 3 : 16 / 9})`, background: canvas, color: ink, fontFamily: font }}
        >
          <div className="absolute left-0 top-0 h-1.5 w-full" style={{ background: slide.color }} />
          {slide.kicker && <div className="mb-3 text-[clamp(12px,1.4vw,18px)] font-medium opacity-60">{slide.kicker}</div>}
          <div className={`flex items-center gap-4 ${p.align === 'center' ? 'justify-center' : p.align === 'right' ? 'justify-end' : ''}`}>
            {node?.sticker && <StickerArt id={node.sticker} size={56} />}
            <h1 className="text-[clamp(28px,4.4vw,64px)] font-bold leading-tight" key={slide.id}>
              {slide.title}
            </h1>
          </div>
          <ul className={`mt-[4%] flex flex-col gap-[1.4vh] ${align}`}>
            {slide.items.slice(0, shown).map((it, i) => (
              <li key={it.id} className="slide-item">
                <div className="flex items-center gap-3 text-[clamp(16px,2.2vw,32px)] font-medium">
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: index === 0 && sheet.settings.rainbow ? paletteById(sheet.settings.paletteId).colors[i % 8] : slide.color }} />
                  {(sheet.nodes[it.id]?.markers ?? []).map((m) => (
                    <MarkerIcon key={m} id={m} size={22} />
                  ))}
                  {it.text}
                </div>
                {it.sub.length > 0 && (
                  <div className="ml-6 mt-1 text-[clamp(12px,1.4vw,20px)] opacity-70">{it.sub.join(' · ')}</div>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="flex h-14 items-center justify-between px-6 text-[13px] text-white/70">
        <button className="flex items-center gap-1.5 rounded-md px-2 py-1 hover:bg-white/10" onClick={() => setUI({ pitchOpen: false })}>
          <X size={15} /> Exit (Esc)
        </button>
        <div className="flex items-center gap-1.5">
          {slides.map((s, i) => (
            <button
              key={s.id + i}
              className={`h-1.5 rounded-full transition-all ${i === index ? 'w-6 bg-white' : 'w-1.5 bg-white/35'}`}
              onClick={() => {
                setIndex(i)
                setReveal(0)
              }}
            />
          ))}
        </div>
        <div className="flex items-center gap-1">
          <button className="rounded-md p-1.5 hover:bg-white/10" onClick={() => { if (index > 0) { setIndex(index - 1); setReveal(0) } }}>
            <ChevronLeft size={18} />
          </button>
          <span className="tabular-nums">
            {index + 1} / {slides.length}
          </span>
          <button className="rounded-md p-1.5 hover:bg-white/10" onClick={() => { if (index < slides.length - 1) { setIndex(index + 1); setReveal(0) } }}>
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
    </div>
  )
}
