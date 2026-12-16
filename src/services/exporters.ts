import type { Box, LayoutResult } from '../layout/engine'
import type { Sheet } from '../model/types'
import { markerById, stickerById } from '../markers/markers'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function shapeSvg(b: Box) {
  const x = b.x - b.w / 2
  const y = b.y - b.h / 2
  const stroke = b.border === 'transparent' ? 'none' : b.border
  if (b.shape === 'diamond') {
    return `<polygon points="${b.x},${y + 1} ${x + b.w - 1},${b.y} ${b.x},${y + b.h - 1} ${x + 1},${b.y}" fill="${b.fill === 'transparent' ? 'none' : b.fill}" stroke="${stroke}" stroke-width="${b.borderWidth}" stroke-linejoin="round"/>`
  }
  if (b.shape === 'underline') {
    return `<line x1="${x}" y1="${y + b.h - b.borderWidth / 2}" x2="${x + b.w}" y2="${y + b.h - b.borderWidth / 2}" stroke="${stroke}" stroke-width="${b.borderWidth}"/>`
  }
  const r = b.shape === 'pill' ? b.h / 2 : b.shape === 'rect' ? 3 : Math.min(8, b.h / 4)
  const inset = b.borderWidth / 2
  return `<rect x="${x + inset}" y="${y + inset}" width="${b.w - b.borderWidth}" height="${b.h - b.borderWidth}" rx="${r}" fill="${b.fill === 'transparent' ? 'none' : b.fill}" stroke="${stroke}" stroke-width="${b.borderWidth}"/>`
}

function contentSvg(b: Box, defs: string[]) {
  const parts: string[] = []
  const stickerH = b.sticker ? 46 : 0
  const markersW = b.markers.length ? b.markers.length * 22 + 2 : 0
  const textH = Math.max(b.lines.length * b.lineHeight, b.markers.length ? 18 : 0)
  const contentH = textH + stickerH
  const rowW = b.w - b.padX * 2 - 2
  const left = b.x - rowW / 2
  const top = b.y - contentH / 2
  if (b.sticker) {
    const s = stickerById(b.sticker)
    if (s) {
      const gid = `g_${b.id.replace(/[^a-z0-9_]/gi, '')}`
      defs.push(`<linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${s.from}"/><stop offset="1" stop-color="${s.to}"/></linearGradient>`)
      parts.push(`<rect x="${b.x - 20}" y="${top}" width="40" height="40" rx="11" fill="url(#${gid})"/>`)
      parts.push(`<text x="${b.x}" y="${top + 26}" text-anchor="middle" font-size="16" font-weight="700" fill="#fff" font-family="system-ui, sans-serif">${esc(s.name[0])}</text>`)
    }
  }
  const rowTop = top + stickerH
  const rowMid = rowTop + textH / 2
  b.markers.forEach((id, i) => {
    const m = markerById(id)
    if (!m) return
    const cx = left + 9 + i * 22
    parts.push(`<circle cx="${cx}" cy="${rowMid}" r="9" fill="${m.color}"/>`)
    const glyph = m.glyph ?? (m.progress !== undefined ? `${m.progress}` : '')
    if (m.progress !== undefined) {
      parts.push(`<circle cx="${cx}" cy="${rowMid}" r="7" fill="#fff"/>`)
      const a = (m.progress / 100) * Math.PI * 2
      if (m.progress >= 100) parts.push(`<circle cx="${cx}" cy="${rowMid}" r="7" fill="${m.color}"/>`)
      else if (m.progress > 0)
        parts.push(`<path d="M${cx},${rowMid} L${cx},${rowMid - 7} A7 7 0 ${m.progress > 50 ? 1 : 0} 1 ${cx + 7 * Math.sin(a)},${rowMid - 7 * Math.cos(a)} Z" fill="${m.color}"/>`)
    } else if (glyph) {
      parts.push(`<text x="${cx}" y="${rowMid + 3.6}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#fff" font-family="system-ui, sans-serif">${glyph}</text>`)
    } else if (m.icon) {
      parts.push(`<circle cx="${cx}" cy="${rowMid}" r="3" fill="#fff"/>`)
    }
  })
  const textLeft = left + markersW
  const textW = rowW - markersW
  const anchor = b.align === 'left' ? 'start' : b.align === 'right' ? 'end' : 'middle'
  const tx = b.align === 'left' ? textLeft : b.align === 'right' ? textLeft + textW : textLeft + textW / 2
  const textTop = rowMid - (b.lines.length * b.lineHeight) / 2
  const deco = [b.strike && 'line-through', b.underline && 'underline'].filter(Boolean).join(' ')
  b.lines.forEach((line, i) => {
    const y = textTop + i * b.lineHeight + b.lineHeight / 2
    parts.push(
      `<text x="${tx}" y="${y}" dominant-baseline="central" text-anchor="${anchor}" fill="${b.textColor}" font-size="${b.fontSize}" font-weight="${b.fontWeight}"${b.italic ? ' font-style="italic"' : ''}${deco ? ` text-decoration="${deco}"` : ''} font-family="${esc(b.fontFamily)}" xml:space="preserve">${esc(line)}</text>`,
    )
  })
  return parts.join('')
}

export function layoutToSvg(layout: LayoutResult, pad = 48): { svg: string; width: number; height: number } {
  const { x0, y0, x1, y1 } = layout.bounds
  const width = Math.ceil(x1 - x0 + pad * 2)
  const height = Math.ceil(y1 - y0 + pad * 2)
  const defs: string[] = []
  const body: string[] = []
  body.push(`<rect x="${x0 - pad}" y="${y0 - pad}" width="${width}" height="${height}" fill="${layout.canvas}"/>`)
  const edgesBelow = layout.edges.filter((e) => e.kind !== 'relationship')
  const rels = layout.edges.filter((e) => e.kind === 'relationship')
  for (const e of edgesBelow) {
    body.push(`<path d="${e.path}" fill="none" stroke="${e.color}" stroke-width="${e.width}" stroke-linecap="round" stroke-linejoin="round"/>`)
    if (e.arrow)
      body.push(`<path d="M2,0 L-12,-7 L-12,7 Z" transform="translate(${e.arrow.x},${e.arrow.y}) rotate(${e.arrow.angle})" fill="${e.color}"/>`)
  }
  for (const id of layout.order) {
    const b = layout.boxes[id]
    body.push(`<g>${shapeSvg(b)}${contentSvg(b, defs)}</g>`)
  }
  for (const b of layout.summaries) body.push(`<g>${shapeSvg(b)}${contentSvg(b, defs)}</g>`)
  for (const e of rels) {
    body.push(`<path d="${e.path}" fill="none" stroke="${e.color}" stroke-width="${e.width}" stroke-dasharray="6 5" stroke-linecap="round"/>`)
    if (e.arrow) body.push(`<path d="M1,0 L-10,-5.5 L-10,5.5 Z" transform="translate(${e.arrow.x},${e.arrow.y}) rotate(${e.arrow.angle})" fill="${e.color}"/>`)
    if (e.label?.text) {
      const w = e.label.text.length * 6.6 + 12
      body.push(`<rect x="${e.label.x - w / 2}" y="${e.label.y - 10}" width="${w}" height="20" rx="4" fill="${layout.canvas}" stroke="${e.color}" stroke-opacity="0.35"/>`)
      body.push(`<text x="${e.label.x}" y="${e.label.y}" dominant-baseline="central" text-anchor="middle" font-size="12" fill="${e.color}" font-family="system-ui, sans-serif">${esc(e.label.text)}</text>`)
    }
  }
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x0 - pad} ${y0 - pad} ${width} ${height}">
<defs>${defs.join('')}</defs>
${body.join('\n')}
</svg>`
  return { svg, width, height }
}

export async function svgToPng(svg: string, width: number, height: number, scale = 2): Promise<Uint8Array> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    const img = new Image()
    img.decoding = 'async'
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('Could not render the map image'))
      img.src = url
    })
    const max = 16000
    const s = Math.min(scale, max / width, max / height)
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(width * s)
    canvas.height = Math.round(height * s)
    const ctx = canvas.getContext('2d')!
    ctx.scale(s, s)
    ctx.drawImage(img, 0, 0, width, height)
    const blob: Blob = await new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encoding failed'))), 'image/png'),
    )
    return new Uint8Array(await blob.arrayBuffer())
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function sheetToMarkdown(sheet: Sheet): string {
  const extra = (sheet.floating ?? []).filter((f) => sheet.nodes[f.id])
  if (extra.length) {
    // each central topic becomes its own section
    return [sheet.rootId, ...extra.map((f) => f.id)].map((id) => sheetToMarkdown({ ...sheet, rootId: id, floating: [], relationships: id === sheet.rootId ? sheet.relationships : [] })).join('\n')
  }
  const out: string[] = []
  const root = sheet.nodes[sheet.rootId]
  const oneLine = (t: string) => t.replace(/\s*\n\s*/g, ' ')
  out.push(`# ${oneLine(root.text)}`, '')
  for (const mid of root.children) {
    const m = sheet.nodes[mid]
    out.push(`## ${oneLine(m.text)}`, '')
    const walk = (id: string, depth: number) => {
      const n = sheet.nodes[id]
      out.push(`${'  '.repeat(depth)}- ${oneLine(n.text)}`)
      n.children.forEach((c) => walk(c, depth + 1))
    }
    m.children.forEach((c) => walk(c, 0))
    if (m.children.length) out.push('')
  }
  if (sheet.relationships.length) {
    out.push('---', '', '**Relationships**', '')
    for (const r of sheet.relationships) {
      const a = sheet.nodes[r.from]
      const b = sheet.nodes[r.to]
      if (a && b) out.push(`- ${oneLine(a.text)} → ${oneLine(b.text)}${r.label ? ` (${r.label})` : ''}`)
    }
    out.push('')
  }
  return out.join('\n')
}
