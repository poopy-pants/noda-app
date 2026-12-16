let ctx: CanvasRenderingContext2D | null = null
const cache = new Map<string, { lines: string[]; width: number }>()

function getCtx() {
  if (!ctx) {
    const c = document.createElement('canvas')
    ctx = c.getContext('2d')
  }
  return ctx!
}

export function fontString(size: number, weight: number, family: string, italic = false) {
  return `${italic ? 'italic ' : ''}${weight} ${size}px ${family}`
}

/** Word-wraps text to maxWidth using the real font metrics. Returns the lines and widest line width. */
export function wrapText(text: string, font: string, maxWidth: number): { lines: string[]; width: number } {
  const key = `${font}|${maxWidth}|${text}`
  const hit = cache.get(key)
  if (hit) return hit
  const c = getCtx()
  c.font = font
  const lines: string[] = []
  let width = 0
  const measure = (s: string) => c.measureText(s).width
  for (const para of (text || ' ').split('\n')) {
    const words = para.split(/(\s+)/)
    let line = ''
    for (const w of words) {
      const test = line + w
      if (measure(test) <= maxWidth || line === '') {
        // a single very long word gets broken by characters
        if (line === '' && measure(w) > maxWidth) {
          let chunk = ''
          for (const ch of w) {
            if (measure(chunk + ch) > maxWidth && chunk) {
              lines.push(chunk)
              width = Math.max(width, measure(chunk))
              chunk = ch
            } else chunk += ch
          }
          line = chunk
        } else line = test
      } else {
        const trimmed = line.replace(/\s+$/, '')
        lines.push(trimmed)
        width = Math.max(width, measure(trimmed))
        line = w.trimStart()
      }
    }
    const trimmed = line.replace(/\s+$/, '')
    lines.push(trimmed)
    width = Math.max(width, measure(trimmed || ' '))
  }
  const res = { lines, width: Math.ceil(width) }
  if (cache.size > 4000) cache.clear()
  cache.set(key, res)
  return res
}
