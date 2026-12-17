import { CHECK_W, LABEL_ROW, RING_W, TASK_ROW, cornerRadius, type Box, type LayoutResult } from '../layout/engine'
import { readableOn } from '../model/themes'
import { taskLine } from '../model/task'
import { isCheckItem, isDone, progressOf } from '../model/checklist'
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
  const r = cornerRadius(b)
  const inset = b.borderWidth / 2
  return `<rect x="${x + inset}" y="${y + inset}" width="${b.w - b.borderWidth}" height="${b.h - b.borderWidth}" rx="${r}" fill="${b.fill === 'transparent' ? 'none' : b.fill}" stroke="${stroke}" stroke-width="${b.borderWidth}"/>`
}

function contentSvg(b: Box, defs: string[]) {
  const parts: string[] = []
  const stickerH = b.sticker ? 46 : 0
  const markersW = b.leadW
  const textH = Math.max(b.lines.length * b.lineHeight, b.markers.length || b.check !== undefined ? 18 : 0, b.progress ? 22 : 0)
  const contentH = textH + stickerH + b.extraH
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
  let lx = left
  if (b.check !== undefined) {
    const c = b.textColor
    parts.push(`<rect x="${lx + 0.8}" y="${rowMid - 7.2}" width="14.4" height="14.4" rx="3.5" fill="${b.check ? c : 'none'}" stroke="${c}" stroke-width="1.6"${b.check ? '' : ' stroke-opacity="0.7"'}/>`)
    if (b.check) parts.push(`<path d="M${lx + 4.6} ${rowMid + 0.4} L${lx + 7} ${rowMid + 2.8} L${lx + 11.6} ${rowMid - 2.6}" fill="none" stroke="${readableOn(c)}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`)
    lx += CHECK_W
  }
  if (b.progress) {
    const { done, total } = b.progress
    const c = b.textColor
    const cx = lx + 11
    const r = 8.8
    const f = total ? done / total : 0
    if (total && done === total) {
      parts.push(`<circle cx="${cx}" cy="${rowMid}" r="${r}" fill="${c}" stroke="${c}" stroke-width="2.4"/>`)
      parts.push(`<path d="M${cx - 4.4} ${rowMid + 0.4} L${cx - 1.3} ${rowMid + 3.5} L${cx + 4.6} ${rowMid - 3.1}" fill="none" stroke="${readableOn(c)}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`)
    } else {
      parts.push(`<circle cx="${cx}" cy="${rowMid}" r="${r}" fill="none" stroke="${c}" stroke-opacity="0.25" stroke-width="2.4"/>`)
      const len = 2 * Math.PI * r
      if (f > 0) parts.push(`<circle cx="${cx}" cy="${rowMid}" r="${r}" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="${len * f} ${len}" transform="rotate(-90 ${cx} ${rowMid})"/>`)
      parts.push(`<text x="${cx}" y="${rowMid}" dominant-baseline="central" text-anchor="middle" font-size="7.9" font-weight="700" fill="${c}" font-family="system-ui, sans-serif">${Math.round(f * 100)}</text>`)
    }
    lx += RING_W
  }
  b.markers.forEach((id, i) => {
    const m = markerById(id)
    if (!m) return
    const cx = lx + 9 + i * 22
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
  const deco = [(b.strike || b.check) && 'line-through', b.underline && 'underline'].filter(Boolean).join(' ')
  b.lines.forEach((line, i) => {
    const y = textTop + i * b.lineHeight + b.lineHeight / 2
    parts.push(
      `<text x="${tx}" y="${y}" dominant-baseline="central" text-anchor="${anchor}" fill="${b.textColor}" font-size="${b.fontSize}" font-weight="${b.fontWeight}"${b.italic ? ' font-style="italic"' : ''}${deco ? ` text-decoration="${deco}"` : ''} font-family="${esc(b.fontFamily)}"${b.check && b.fill === 'transparent' ? ' opacity="0.55"' : ''} xml:space="preserve">${esc(line)}</text>`,
    )
  })
  // label chips and task line under the text
  let ey = rowTop + textH
  const font = esc(b.fontFamily)
  if (b.labels.length) {
    const total = b.labelW.reduce((a, w) => a + w, 0) + (b.labels.length - 1) * 4
    let lx = b.x - total / 2
    const cy = ey + LABEL_ROW - 9
    b.labels.forEach((l, i) => {
      const w = b.labelW[i]
      parts.push(`<rect x="${lx}" y="${cy - 9}" width="${w}" height="18" rx="9" fill="${b.textColor}" fill-opacity="0.12"/>`)
      parts.push(`<text x="${lx + w / 2}" y="${cy}" dominant-baseline="central" text-anchor="middle" font-size="11" font-weight="500" fill="${b.textColor}" font-family="${font}">${esc(l)}</text>`)
      lx += w + 4
    })
    ey += LABEL_ROW
  }
  if (b.taskText || b.taskProgress !== undefined) {
    const cy = ey + TASK_ROW - 7
    const label = [b.taskText, b.taskProgress !== undefined ? `${b.taskProgress}%` : ''].filter(Boolean).join('  ·  ')
    parts.push(`<text x="${b.x}" y="${cy}" dominant-baseline="central" text-anchor="middle" font-size="11" fill="${b.textColor}" fill-opacity="0.8" font-family="${font}">${esc(label)}</text>`)
  }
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
    body.push(`<path d="${e.path}" fill="${e.fill ?? 'none'}"${e.fill ? ' fill-opacity="0.07"' : ''} stroke="${e.color}" stroke-width="${e.width}"${e.dashed ? ' stroke-dasharray="6 5"' : ''} stroke-linecap="round" stroke-linejoin="round"/>`)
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
  const oneLine0 = (t: string) => t.replace(/\s*\n\s*/g, ' ')
  const tag = (id: string) => {
    const p = progressOf(sheet.nodes, id)
    return p ? ` (${p.done}/${p.total})` : ''
  }
  const oneLine = (t: string) => oneLine0(t)
  out.push(`# ${oneLine(root.text)}${tag(root.id)}`, '')
  for (const mid of root.children) {
    const m = sheet.nodes[mid]
    const box = isCheckItem(sheet.nodes, mid) ? (isDone(sheet.nodes, mid) ? '☑ ' : '☐ ') : ''
    out.push(`## ${box}${oneLine(m.text)}${tag(mid)}`, '')
    const walk = (id: string, depth: number) => {
      const n = sheet.nodes[id]
      const box = isCheckItem(sheet.nodes, id) ? (isDone(sheet.nodes, id) ? '[x] ' : '[ ] ') : ''
      const extra = [n.labels?.length ? n.labels.map((l) => `\`${l}\``).join(' ') : '', taskLine(n.task), n.task?.progress !== undefined ? `${n.task.progress}%` : ''].filter(Boolean).join(' · ')
      out.push(`${'  '.repeat(depth)}- ${box}${oneLine(n.text)}${tag(id)}${extra ? ` — ${extra}` : ''}`)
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
