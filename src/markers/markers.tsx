import type { ComponentType } from 'react'
import {
  Anchor, Bike, BookOpen, Camera, Check, CircleHelp, Cloud, Coffee, Crown, Flag, Flame, Gamepad2, Gem, Gift, Globe,
  Heart, Hourglass, Leaf, Lightbulb, Music, Palette, PartyPopper, Pencil, Phone, Pin, Plane, Play, Puzzle, Rocket,
  Smile, Star, Sun, Target, ThumbsDown, ThumbsUp, Trophy, User, Zap, Exclamation,
} from './icons'

type Icon = ComponentType<{ size?: number; color?: string; strokeWidth?: number; fill?: string }>

export const MARKER_COLORS = ['#EF4444', '#F97316', '#EAB308', '#10B981', '#3B82F6', '#6366F1', '#9CA3AF']

export interface MarkerDef {
  id: string
  group: string
  color: string
  glyph?: string
  icon?: Icon
  progress?: number
}

export interface MarkerGroup {
  id: string
  name: string
  items: MarkerDef[]
}

const colored = (group: string, extra: (c: string, i: number) => Partial<MarkerDef>): MarkerDef[] =>
  MARKER_COLORS.map((color, i) => ({ id: `${group}-${i + 1}`, group, color, ...extra(color, i) }))

const SYMBOLS: [string, Icon, string][] = [
  ['heart', Heart, '#EF4444'], ['thumbs-up', ThumbsUp, '#F97316'], ['thumbs-down', ThumbsDown, '#3B82F6'],
  ['pin', Pin, '#EF4444'], ['idea', Lightbulb, '#EAB308'], ['zap', Zap, '#3B82F6'], ['time', Hourglass, '#F97316'],
  ['phone', Phone, '#10B981'], ['pencil', Pencil, '#F97316'], ['music', Music, '#6366F1'], ['game', Gamepad2, '#EAB308'],
  ['plane', Plane, '#3B82F6'], ['warning', Exclamation, '#EF4444'], ['question', CircleHelp, '#3B82F6'],
]

export const MARKER_GROUPS: MarkerGroup[] = [
  { id: 'tag', name: 'Tag', items: colored('tag', () => ({})) },
  { id: 'priority', name: 'Priority', items: colored('priority', (_c, i) => ({ glyph: String(i + 1) })) },
  {
    id: 'task',
    name: 'Task',
    items: [0, 13, 25, 50, 75, 88, 100].map((p) => ({ id: `task-${p}`, group: 'task', color: '#10B981', progress: p })),
  },
  { id: 'flag', name: 'Flag', items: colored('flag', () => ({ icon: Flag })) },
  { id: 'star', name: 'Star', items: colored('star', () => ({ icon: Star })) },
  { id: 'people', name: 'People', items: colored('people', () => ({ icon: User })) },
  { id: 'symbol', name: 'Symbol', items: SYMBOLS.map(([id, icon, color]) => ({ id: `symbol-${id}`, group: 'symbol', color, icon })) },
]

const ALL = new Map(MARKER_GROUPS.flatMap((g) => g.items).map((m) => [m.id, m]))
export const markerById = (id: string) => ALL.get(id)
export const markerGroupOf = (id: string) => id.split('-')[0]

export function MarkerIcon({ id, size = 18 }: { id: string; size?: number }) {
  const m = markerById(id)
  if (!m) return null
  if (m.progress !== undefined) {
    const p = m.progress
    const r = 7
    const a = (p / 100) * Math.PI * 2
    const x = 9 + r * Math.sin(a)
    const y = 9 - r * Math.cos(a)
    const large = p > 50 ? 1 : 0
    return (
      <svg width={size} height={size} viewBox="0 0 18 18" aria-label={`Task ${p}%`}>
        <circle cx="9" cy="9" r="8.5" fill={m.color} />
        <circle cx="9" cy="9" r="7" fill="#fff" />
        {p === 0 && <path d="M7.3 5.8 L12 9 L7.3 12.2 Z" fill={m.color} />}
        {p > 0 && p < 100 && <path d={`M9 9 L9 2 A7 7 0 ${large} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`} fill={m.color} />}
        {p === 100 && (
          <>
            <circle cx="9" cy="9" r="7" fill={m.color} />
            <path d="M5.5 9.2 L8 11.6 L12.6 6.6" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
      </svg>
    )
  }
  const Ico = m.icon
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" aria-label={m.id}>
      <circle cx="9" cy="9" r="9" fill={m.color} />
      {m.glyph && (
        <text x="9" y="12.6" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#fff" fontFamily="system-ui, sans-serif">
          {m.glyph}
        </text>
      )}
      {Ico && (
        <foreignObject x="3.5" y="3.5" width="11" height="11">
          <div style={{ display: 'flex', width: 11, height: 11 }}>
            <Ico size={11} color="#fff" strokeWidth={2.6} />
          </div>
        </foreignObject>
      )}
    </svg>
  )
}

// ---------- stickers ----------
export interface StickerDef {
  id: string
  name: string
  icon: Icon
  from: string
  to: string
}

export const STICKERS: StickerDef[] = [
  { id: 'rocket', name: 'Rocket', icon: Rocket, from: '#FF7A59', to: '#F0465B' },
  { id: 'trophy', name: 'Trophy', icon: Trophy, from: '#FBBF24', to: '#F59E0B' },
  { id: 'idea', name: 'Idea', icon: Lightbulb, from: '#FDE047', to: '#F59E0B' },
  { id: 'target', name: 'Target', icon: Target, from: '#F87171', to: '#DC2626' },
  { id: 'coffee', name: 'Coffee', icon: Coffee, from: '#C08457', to: '#7C4A2D' },
  { id: 'heart', name: 'Heart', icon: Heart, from: '#FB7185', to: '#E11D48' },
  { id: 'sun', name: 'Sun', icon: Sun, from: '#FCD34D', to: '#F97316' },
  { id: 'cloud', name: 'Cloud', icon: Cloud, from: '#7DD3FC', to: '#3B82F6' },
  { id: 'book', name: 'Book', icon: BookOpen, from: '#A78BFA', to: '#6D28D9' },
  { id: 'camera', name: 'Camera', icon: Camera, from: '#94A3B8', to: '#475569' },
  { id: 'gift', name: 'Gift', icon: Gift, from: '#F472B6', to: '#DB2777' },
  { id: 'puzzle', name: 'Puzzle', icon: Puzzle, from: '#34D399', to: '#059669' },
  { id: 'flame', name: 'Flame', icon: Flame, from: '#FDBA74', to: '#EA580C' },
  { id: 'leaf', name: 'Leaf', icon: Leaf, from: '#86EFAC', to: '#16A34A' },
  { id: 'globe', name: 'Globe', icon: Globe, from: '#67E8F9', to: '#0891B2' },
  { id: 'smile', name: 'Smile', icon: Smile, from: '#FDE68A', to: '#EAB308' },
  { id: 'bike', name: 'Bike', icon: Bike, from: '#5EEAD4', to: '#0D9488' },
  { id: 'palette', name: 'Palette', icon: Palette, from: '#F9A8D4', to: '#A855F7' },
  { id: 'anchor', name: 'Anchor', icon: Anchor, from: '#93C5FD', to: '#1D4ED8' },
  { id: 'crown', name: 'Crown', icon: Crown, from: '#FDE047', to: '#CA8A04' },
  { id: 'gem', name: 'Gem', icon: Gem, from: '#A5F3FC', to: '#6366F1' },
  { id: 'party', name: 'Party', icon: PartyPopper, from: '#FDA4AF', to: '#F97316' },
  { id: 'play', name: 'Play', icon: Play, from: '#6EE7B7', to: '#10B981' },
  { id: 'done', name: 'Done', icon: Check, from: '#4ADE80', to: '#15803D' },
]

export const stickerById = (id?: string) => STICKERS.find((s) => s.id === id)

export function StickerArt({ id, size = 40 }: { id: string; size?: number }) {
  const s = stickerById(id)
  if (!s) return null
  const Ico = s.icon
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.28,
        background: `linear-gradient(145deg, ${s.from}, ${s.to})`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: `0 ${size * 0.06}px ${size * 0.18}px ${s.to}55, inset 0 1px 0 #ffffff55`,
      }}
      title={s.name}
    >
      <Ico size={size * 0.55} color="#fff" strokeWidth={2.2} />
    </div>
  )
}
