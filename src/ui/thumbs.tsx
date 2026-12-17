import type { StructureId } from '../model/types'
import type { Theme } from '../model/themes'
import { paletteById } from '../model/themes'

export const STRUCTURES: { id: StructureId; name: string; group: string; hint: string }[] = [
  { id: 'mindmap', name: 'Mind Map', group: 'Mind Map', hint: 'Balanced left and right' },
  { id: 'logic-right', name: 'Logic Chart', group: 'Logic Chart', hint: 'Flows to the right' },
  { id: 'logic-left', name: 'Logic Chart (Left)', group: 'Logic Chart', hint: 'Flows to the left' },
  { id: 'brace', name: 'Brace Map', group: 'Brace Map', hint: 'Parts grouped by braces' },
  { id: 'tree', name: 'Org Chart', group: 'Org Chart', hint: 'Top-down hierarchy' },
  { id: 'tree-right', name: 'Tree Chart', group: 'Tree Chart', hint: 'Indented, top to bottom' },
  { id: 'timeline', name: 'Timeline', group: 'Timeline', hint: 'Events along a spine' },
  { id: 'fishbone', name: 'Fishbone', group: 'Fishbone', hint: 'Cause and effect' },
  { id: 'tree-table', name: 'Tree Table', group: 'Tree Table', hint: 'Branches as nested rows' },
  { id: 'matrix', name: 'Matrix', group: 'Matrix', hint: 'Topics in rows and columns' },
  { id: 'grid', name: 'Grid', group: 'Grid', hint: 'Each topic in its own card' },
]

const L = '#C9CDD6'
const D = '#4B5563'

/** Small hand-drawn previews of each structure. */
export function StructureThumb({ id, w = 96, h = 52 }: { id: StructureId; w?: number; h?: number }) {
  const box = (x: number, y: number, bw: number, bh: number, fill = L, r = 2) => <rect x={x} y={y} width={bw} height={bh} rx={r} fill={fill} />
  const line = (d: string, c = '#9AA1AE', sw = 1.2) => <path d={d} stroke={c} strokeWidth={sw} fill="none" strokeLinecap="round" />
  let g: React.ReactNode
  switch (id) {
    case 'mindmap':
      g = (
        <>
          {line('M48,26 C58,26 58,12 68,12 M48,26 C58,26 58,40 68,40 M48,26 C38,26 38,12 28,12 M48,26 C38,26 38,40 28,40')}
          {box(38, 21, 20, 10, D, 3)}
          {box(68, 8, 18, 7)}
          {box(68, 36, 18, 7)}
          {box(10, 8, 18, 7)}
          {box(10, 36, 18, 7)}
        </>
      )
      break
    case 'logic-right':
    case 'logic-left': {
      const m = id === 'logic-left'
      g = (
        <g transform={m ? `translate(${w},0) scale(-1,1)` : undefined}>
          {line('M28,26 H34 V10 H44 M34,26 H44 M34,26 V42 H44 M62,10 H66 V5 H72 M66,10 V15 H72')}
          {box(8, 21, 20, 10, D, 3)}
          {box(44, 6, 18, 8)}
          {box(44, 22, 18, 8)}
          {box(44, 38, 18, 8)}
          {box(72, 2, 14, 6)}
          {box(72, 12, 14, 6)}
        </g>
      )
      break
    }
    case 'tree':
      g = (
        <>
          {line('M48,15 V21 H22 V27 M48,21 H74 V27 M48,21 V27 M18,34 V44 H24')}
          {box(38, 5, 20, 10, D, 3)}
          {box(12, 27, 20, 7)}
          {box(38, 27, 20, 7)}
          {box(64, 27, 20, 7)}
          {box(24, 41, 14, 6)}
        </>
      )
      break
    case 'timeline':
      g = (
        <>
          {line('M20,26 H90', '#6B7280', 1.6)}
          <path d="M92,26 L87,23 L87,29 Z" fill="#6B7280" />
          {line('M34,22 V10 H40 M58,30 V42 H64 M76,22 V12 H80')}
          {box(4, 21, 16, 10, D, 3)}
          {box(28, 22, 14, 8)}
          {box(52, 22, 14, 8)}
          {box(70, 22, 14, 8)}
          {box(40, 7, 14, 6)}
          {box(64, 39, 14, 6)}
          {box(80, 9, 12, 6)}
        </>
      )
      break
    case 'fishbone':
      g = (
        <>
          {line('M8,26 H72', '#6B7280', 1.6)}
          {line('M58,26 L48,10 M58,26 L48,42 M36,26 L26,10 M36,26 L26,42')}
          {line('M52,18 H44 M30,18 H22 M52,34 H44')}
          {box(72, 20, 18, 12, D, 3)}
          {box(40, 5, 16, 6)}
          {box(40, 41, 16, 6)}
          {box(18, 5, 16, 6)}
          {box(18, 41, 16, 6)}
        </>
      )
      break
  }
  return (
    <svg width={w} height={h} viewBox="0 0 96 52" aria-hidden>
      {g}
    </svg>
  )
}

export function ThemeThumb({ theme, w = 72, h = 46 }: { theme: Theme; w?: number; h?: number }) {
  const pal = paletteById(theme.palette).colors
  const rootFill = theme.root.fill
  const mainFill = (i: number) => (theme.main.fill === 'branch' ? pal[i] : theme.main.fill === 'mix' ? `${pal[i]}44` : theme.main.fill)
  return (
    <svg width={w} height={h} viewBox="0 0 72 46" aria-hidden>
      <rect width="72" height="46" fill={theme.canvas} />
      <path d="M26,23 C34,23 34,10 42,10 M26,23 H42 M26,23 C34,23 34,36 42,36" stroke={pal[0]} strokeWidth="1.2" fill="none" />
      <path d="M26,23 C34,23 34,36 42,36" stroke={pal[2]} strokeWidth="1.2" fill="none" />
      <path d="M26,23 H42" stroke={pal[1]} strokeWidth="1.2" fill="none" />
      <rect x="8" y="18" width="20" height="10" rx="2.5" fill={rootFill} stroke={theme.root.border === 'none' ? 'none' : theme.root.border} strokeWidth="0.8" />
      {[10, 23, 36].map((y, i) => (
        <rect
          key={y}
          x="42"
          y={y - 4}
          width="20"
          height="8"
          rx={theme.main.shape === 'pill' ? 4 : 2}
          fill={mainFill(i)}
          stroke={theme.main.border === 'branch' ? pal[i] : 'none'}
          strokeWidth="0.8"
        />
      ))}
    </svg>
  )
}

export function PaletteStrip({ id, className = '' }: { id: string; className?: string }) {
  const p = paletteById(id)
  return (
    <div className={`flex overflow-hidden rounded ${className}`}>
      {p.colors.slice(0, 6).map((c, i) => (
        <span key={i} className="h-full flex-1" style={{ background: c }} />
      ))}
    </div>
  )
}
