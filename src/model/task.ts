import type { TaskInfo } from './types'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const parse = (d?: string) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T00:00:00`) : null)
const short = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]}`
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Days from start to end, counting both ends (so a one-day task is 1 day). */
export function daysBetween(start?: string, end?: string): number | undefined {
  const a = parse(start)
  const b = parse(end)
  if (!a || !b) return undefined
  return Math.max(1, Math.round((b.getTime() - a.getTime()) / 86400000) + 1)
}

export function addDays(start: string, days: number): string | undefined {
  const a = parse(start)
  if (!a) return undefined
  a.setDate(a.getDate() + Math.max(1, days) - 1)
  return iso(a)
}

/** One short line for the topic, e.g. "12 Dec → 15 Dec · 4 days". */
export function taskLine(t: TaskInfo | undefined): string {
  if (!t) return ''
  const a = parse(t.start)
  const b = parse(t.end)
  const days = t.days ?? daysBetween(t.start, t.end)
  const parts: string[] = []
  if (a && b) parts.push(`${short(a)} → ${short(b)}`)
  else if (a) parts.push(`From ${short(a)}`)
  else if (b) parts.push(`Due ${short(b)}`)
  if (days) parts.push(`${days} day${days === 1 ? '' : 's'}`)
  return parts.join(' · ')
}

export const hasTask = (t: TaskInfo | undefined) => !!t && (!!t.start || !!t.end || !!t.days || t.progress !== undefined)
