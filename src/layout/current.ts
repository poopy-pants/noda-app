import type { LayoutResult } from './engine'

let current: LayoutResult | null = null
export const setCurrentLayout = (l: LayoutResult) => {
  current = l
}
export const getCurrentLayout = () => current

const DIRS: Record<string, [number, number]> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowDown: [0, 1],
  ArrowUp: [0, -1],
}

/** Spatial navigation: nearest visible topic in the arrow's direction. */
export function neighbor(fromId: string, key: string): string | null {
  const l = current
  if (!l) return null
  const from = l.boxes[fromId]
  const v = DIRS[key]
  if (!from || !v) return null
  let best: string | null = null
  let bestScore = Infinity
  for (const id of l.order) {
    if (id === fromId) continue
    const c = l.boxes[id]
    const dx = c.x - from.x
    const dy = c.y - from.y
    // gap along the travel axis, measured edge to edge
    const along = v[0] ? (dx * v[0] - (from.w + c.w) / 2) : (dy * v[1] - (from.h + c.h) / 2)
    const centerAlong = dx * v[0] + dy * v[1]
    if (centerAlong <= 2 || along < -Math.min(from.w, c.w) / 2) continue
    // perpendicular offset, zero when the boxes overlap on that axis
    const perp = v[0]
      ? Math.max(0, Math.abs(dy) - (from.h + c.h) / 2)
      : Math.max(0, Math.abs(dx) - (from.w + c.w) / 2)
    const score = Math.max(0, along) + perp * 2.2 + Math.abs(v[0] ? dy : dx) * 0.05
    if (score < bestScore) {
      bestScore = score
      best = id
    }
  }
  return best
}
