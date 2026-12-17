import type { FontId, ShapeId } from './types'

export interface Palette {
  id: string
  name: string
  group: 'colorful' | 'classic'
  colors: string[]
}

export const PALETTES: Palette[] = [
  { id: 'vivid', name: 'Vivid', group: 'colorful', colors: ['#F04E4E', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6', '#EC4899', '#14B8A6', '#F97316'] },
  { id: 'neon', name: 'Neon Pastel', group: 'colorful', colors: ['#7DD3FC', '#F0ABFC', '#86EFAC', '#FDE68A', '#FCA5A5', '#A5B4FC', '#5EEAD4', '#FDBA74'] },
  { id: 'earth', name: 'Earth', group: 'classic', colors: ['#B5543C', '#C98B2B', '#6B8E4E', '#3E7C87', '#8C5A7A', '#9C6B3F', '#5A6E8C', '#A0522D'] },
  { id: 'cyan', name: 'Blueprint', group: 'classic', colors: ['#67E8F9', '#38BDF8', '#A5F3FC', '#7DD3FC', '#22D3EE', '#BAE6FD'] },
  { id: 'ember', name: 'Ember', group: 'colorful', colors: ['#F0465B', '#4A63F0', '#F1E6D8', '#D8323F', '#F59E0B', '#2EC4B6'] },
  { id: 'sunrise', name: 'Sunrise', group: 'colorful', colors: ['#F2C46D', '#F2995A', '#E7745B', '#C9665F', '#14A38B', '#2F5D62'] },
  { id: 'lagoon', name: 'Lagoon', group: 'colorful', colors: ['#5CE1E6', '#38B6FF', '#1D7FD1', '#0E4C92', '#0B2447', '#19A7CE'] },
  { id: 'candy', name: 'Candy', group: 'colorful', colors: ['#FF8FAB', '#FFB703', '#FB8500', '#8ECAE6', '#219EBC', '#C77DFF'] },
  { id: 'blossom', name: 'Blossom', group: 'colorful', colors: ['#F7C5D4', '#F49FB6', '#E57A9A', '#C9A6C7', '#A3C4DC', '#D8B4A0'] },
  { id: 'grove', name: 'Grove', group: 'classic', colors: ['#D9B44A', '#5C7F4F', '#8DA05C', '#B5C99A', '#3A5A40', '#A27B5C'] },
  { id: 'violet', name: 'Violet', group: 'colorful', colors: ['#F5D0A9', '#E9A6F0', '#C084FC', '#A855F7', '#7E22CE', '#6366F1'] },
  { id: 'slate', name: 'Slate', group: 'classic', colors: ['#334155', '#475569', '#64748B', '#0F766E', '#7C2D12', '#1E3A8A'] },
]

export const paletteById = (id: string) => PALETTES.find((p) => p.id === id) ?? PALETTES[0]

/** 'branch' = branch colour, 'mix' = branch colour blended into the canvas, 'none' = transparent, otherwise a literal colour. */
export type Paint = 'branch' | 'mix' | 'none' | string

export interface LevelStyle {
  fill: Paint
  text: 'auto' | string
  border: Paint
  shape: ShapeId
  fontSize: number
  weight: number
  mix?: number
}

export interface Theme {
  id: string
  name: string
  canvas: string
  dark: boolean
  grid: 'dots' | 'lines'
  gridColor: string
  font: FontId
  palette: string
  accent: string
  root: LevelStyle
  main: LevelStyle
  sub: LevelStyle
  relColor: string
  summaryColor: string
  selection: string
}

export const THEMES: Theme[] = [
  {
    id: 'minimal-light',
    name: 'Minimal Light',
    canvas: '#FFFFFF',
    dark: false,
    grid: 'dots',
    gridColor: '#D9DCE3',
    font: 'system',
    palette: 'vivid',
    accent: '#3B82F6',
    root: { fill: '#1F2430', text: '#FFFFFF', border: 'none', shape: 'rounded', fontSize: 26, weight: 600 },
    main: { fill: 'branch', text: 'auto', border: 'none', shape: 'rounded', fontSize: 17, weight: 500 },
    sub: { fill: '#FFFFFF', text: '#1F2430', border: 'branch', shape: 'rounded', fontSize: 14, weight: 400 },
    relColor: '#7B8494',
    summaryColor: '#7B8494',
    selection: '#2F80ED',
  },
  {
    id: 'midnight-dark',
    name: 'Midnight Dark',
    canvas: '#121316',
    dark: true,
    grid: 'dots',
    gridColor: '#2A2C33',
    font: 'system',
    palette: 'neon',
    accent: '#7DD3FC',
    root: { fill: '#F4F4F5', text: '#121316', border: 'none', shape: 'rounded', fontSize: 26, weight: 600 },
    main: { fill: 'branch', text: 'auto', border: 'none', shape: 'pill', fontSize: 17, weight: 500 },
    sub: { fill: '#1C1D22', text: '#E4E4E7', border: 'branch', shape: 'rounded', fontSize: 14, weight: 400 },
    relColor: '#A1A1AA',
    summaryColor: '#A1A1AA',
    selection: '#38BDF8',
  },
  {
    id: 'warm-paper',
    name: 'Warm Paper',
    canvas: '#FAF8F5',
    dark: false,
    grid: 'dots',
    gridColor: '#E4DDD2',
    font: 'serif',
    palette: 'earth',
    accent: '#B5543C',
    root: { fill: '#3D3027', text: '#FAF8F5', border: 'none', shape: 'rounded', fontSize: 26, weight: 600 },
    main: { fill: 'branch', text: 'auto', border: 'none', shape: 'rounded', fontSize: 17, weight: 500 },
    sub: { fill: 'none', text: '#3D3027', border: 'branch', shape: 'underline', fontSize: 14, weight: 400 },
    relColor: '#8A7A6B',
    summaryColor: '#8A7A6B',
    selection: '#C2410C',
  },
  {
    id: 'blueprint',
    name: 'Technical Blueprint',
    canvas: '#0F172A',
    dark: true,
    grid: 'lines',
    gridColor: '#1C2B47',
    font: 'mono',
    palette: 'cyan',
    accent: '#67E8F9',
    root: { fill: '#0F172A', text: '#E0F2FE', border: '#67E8F9', shape: 'rect', fontSize: 24, weight: 600 },
    main: { fill: 'mix', mix: 0.14, text: '#E0F2FE', border: 'branch', shape: 'rect', fontSize: 16, weight: 500 },
    sub: { fill: 'none', text: '#BAE6FD', border: 'branch', shape: 'underline', fontSize: 13, weight: 400 },
    relColor: '#67E8F9',
    summaryColor: '#38BDF8',
    selection: '#F472B6',
  },
  {
    id: 'cocoa',
    name: 'Cocoa Ember',
    canvas: '#3A2E28',
    dark: true,
    grid: 'dots',
    gridColor: '#4A3B33',
    font: 'system',
    palette: 'ember',
    accent: '#F0465B',
    root: { fill: '#FFFFFF', text: '#2B2321', border: 'none', shape: 'rounded', fontSize: 26, weight: 500 },
    main: { fill: 'branch', text: 'auto', border: 'none', shape: 'rect', fontSize: 17, weight: 500 },
    sub: { fill: 'mix', mix: 0.22, text: '#F4E9E5', border: 'none', shape: 'rect', fontSize: 14, weight: 400 },
    relColor: '#E9C8B8',
    summaryColor: '#E9C8B8',
    selection: '#33B5F0',
  },
]

export const themeById = (id: string) => THEMES.find((t) => t.id === id) ?? THEMES[0]

export const FONTS: Record<FontId, { label: string; css: string }> = {
  system: { label: 'Default', css: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, 'Helvetica Neue', Arial, sans-serif" },
  serif: { label: 'Serif', css: "Charter, 'Iowan Old Style', Georgia, Cambria, 'Times New Roman', serif" },
  rounded: { label: 'Rounded', css: "ui-rounded, 'SF Pro Rounded', 'Nunito', 'Varela Round', 'Segoe UI', sans-serif" },
  mono: { label: 'Monospace', css: "ui-monospace, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace" },
}

// ---------- colour helpers ----------
function parseHex(hex: string): [number, number, number] {
  let h = hex.replace('#', '').trim()
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  const n = parseInt(h.slice(0, 6), 16)
  if (Number.isNaN(n)) return [128, 128, 128]
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const toHex = (r: number, g: number, b: number) =>
  '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')

export function mix(a: string, b: string, t: number) {
  const [r1, g1, b1] = parseHex(a)
  const [r2, g2, b2] = parseHex(b)
  return toHex(r1 * t + r2 * (1 - t), g1 * t + g2 * (1 - t), b1 * t + b2 * (1 - t))
}

export function luminance(hex: string) {
  const [r, g, b] = parseHex(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export const readableOn = (bg: string, dark = '#1A1A1A', light = '#FFFFFF') => (luminance(bg) > 0.42 ? dark : light)

/** Re-dress a theme's topics in one of the alternative looks (the style variants in the layout gallery). */
export function withLook(t: Theme, look: import('./types').LookId | undefined): Theme {
  if (!look || look === 'theme') return t
  const lv = (base: LevelStyle, patch: Partial<LevelStyle>): LevelStyle => ({ ...base, ...patch })
  switch (look) {
    case 'outline':
      // hollow topics with a coloured edge
      return { ...t, main: lv(t.main, { fill: 'none', border: 'branch', text: 'auto' }), sub: lv(t.sub, { fill: 'none', border: 'branch', text: 'auto' }) }
    case 'underline':
      // text sitting on a coloured line
      return { ...t, main: lv(t.main, { shape: 'underline', fill: 'none', border: 'branch', text: 'auto' }), sub: lv(t.sub, { shape: 'underline', fill: 'none', border: 'branch', text: 'auto' }) }
    case 'pill':
      return { ...t, root: lv(t.root, { shape: 'pill' }), main: lv(t.main, { shape: 'pill' }), sub: lv(t.sub, { shape: 'pill' }) }
    case 'soft':
      // gentle tinted boxes, no hard edges
      return { ...t, main: lv(t.main, { fill: 'mix', border: 'none', text: 'auto', mix: 0.22 }), sub: lv(t.sub, { fill: 'mix', border: 'none', text: 'auto', mix: 0.12 }) }
    case 'plain':
      // headings underlined, details as plain text
      return { ...t, main: lv(t.main, { shape: 'underline', fill: 'none', border: 'branch', text: 'auto' }), sub: lv(t.sub, { shape: 'rect', fill: 'none', border: 'none', text: 'auto' }) }
    case 'square':
      return { ...t, root: lv(t.root, { shape: 'rect' }), main: lv(t.main, { shape: 'rect' }), sub: lv(t.sub, { shape: 'rect' }) }
  }
  return t
}
