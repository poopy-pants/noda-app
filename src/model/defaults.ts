import type { MapFile, MapSettings, NodeItem, Sheet, StructureId } from './types'
import { themeById } from './themes'

let counter = 0
export const uid = (prefix = 'n') =>
  `${prefix}_${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`

export function defaultSettings(structure: StructureId = 'mindmap', themeId = 'minimal-light'): MapSettings {
  const theme = themeById(themeId)
  return {
    structure,
    themeId,
    paletteId: theme.palette,
    rainbow: true,
    connector: structure === 'logic-right' || structure === 'logic-left' || structure === 'tree' ? 'elbow' : 'curve',
    dotGrid: true,
    font: theme.font,
    lineWidth: 'default',
    balanced: true,
    compact: false,
    relFollowTopic: false,
    pitch: { aspect: 'auto', topicSlides: 'auto', delivery: 'one', align: 'left' },
  }
}

export function blankSheet(title = 'Map 1', structure: StructureId = 'mindmap', themeId = 'minimal-light'): Sheet {
  const rootId = uid('root')
  const nodes: Record<string, NodeItem> = {
    [rootId]: { id: rootId, text: 'Central Topic', parentId: null, children: [] },
  }
  return { id: uid('s'), title, rootId, nodes, relationships: [], summaries: [], settings: defaultSettings(structure, themeId) }
}

/** Builds a sheet from a nested outline: [text, children[]] */
type Outline = [string, Outline[]?]
export function sheetFromOutline(title: string, outline: Outline, settings: MapSettings): Sheet {
  const nodes: Record<string, NodeItem> = {}
  const build = (o: Outline, parentId: string | null): string => {
    const id = parentId ? uid('n') : uid('root')
    nodes[id] = { id, text: o[0], parentId, children: [] }
    nodes[id].children = (o[1] ?? []).map((c) => build(c, id))
    return id
  }
  const rootId = build(outline, null)
  return { id: uid('s'), title, rootId, nodes, relationships: [], summaries: [], settings }
}

export function sampleFile(): MapFile {
  const sheet = sheetFromOutline(
    'Map 1',
    [
      'Central Topic',
      [
        ['Goals', [['Ship a calm, fast editor'], ['Keep every file local']]],
        ['Ideas', [['Keyboard-first editing'], ['Five layout structures'], ['Rainbow branches']]],
        ['Tasks', [['Draft the outline', [['Collect notes'], ['Group by theme']]], ['Review with the team']]],
        ['Resources', [['Reading list'], ['Reference sketches']]],
      ],
    ],
    defaultSettings('mindmap', 'minimal-light'),
  )
  const ids = Object.values(sheet.nodes)
  const find = (t: string) => ids.find((n) => n.text === t)!.id
  sheet.relationships.push({ id: uid('r'), from: find('Keyboard-first editing'), to: find('Draft the outline'), label: 'enables' })
  sheet.nodes[find('Goals')].markers = ['priority-1']
  sheet.nodes[find('Tasks')].markers = ['task-50']
  return { app: 'noda', version: 1, title: 'Untitled Map', sheets: [sheet], activeSheetId: sheet.id }
}

export function blankFile(): MapFile {
  const sheet = blankSheet()
  return { app: 'noda', version: 1, title: 'Untitled Map', sheets: [sheet], activeSheetId: sheet.id }
}

/** Accepts anything parsed from JSON and returns a valid MapFile or throws. */
export function normalizeFile(raw: unknown): MapFile {
  const r = raw as Partial<MapFile> & { nodes?: unknown }
  if (!r || typeof r !== 'object') throw new Error('Not a Noda file')
  if (!Array.isArray(r.sheets) || r.sheets.length === 0) throw new Error('This file has no map sheets')
  const sheets = r.sheets.map((s, i) => {
    if (!s.nodes || !s.rootId || !s.nodes[s.rootId]) throw new Error('A sheet is missing its central topic')
    return {
      id: s.id ?? uid('s'),
      title: s.title ?? `Map ${i + 1}`,
      rootId: s.rootId,
      nodes: s.nodes,
      floating: (s.floating ?? []).filter((f) => s.nodes[f.id]),
      relationships: s.relationships ?? [],
      summaries: s.summaries ?? [],
      settings: { ...defaultSettings(s.settings?.structure, s.settings?.themeId), ...s.settings, pitch: { ...defaultSettings().pitch, ...(s.settings?.pitch ?? {}) } },
    } as Sheet
  })
  const active = sheets.find((s) => s.id === r.activeSheetId) ? r.activeSheetId! : sheets[0].id
  return { app: 'noda', version: 1, title: r.title ?? 'Untitled Map', sheets, activeSheetId: active }
}

// ---------- tree helpers ----------
export function descendants(sheet: Sheet, id: string): string[] {
  const out: string[] = []
  const walk = (nid: string) => {
    for (const c of sheet.nodes[nid]?.children ?? []) {
      out.push(c)
      walk(c)
    }
  }
  walk(id)
  return out
}

export function depthOf(sheet: Sheet, id: string) {
  let d = 0
  let n = sheet.nodes[id]
  while (n && n.parentId) {
    d++
    n = sheet.nodes[n.parentId]
  }
  return d
}

export function isAncestor(sheet: Sheet, ancestor: string, id: string) {
  let n = sheet.nodes[id]
  while (n && n.parentId) {
    if (n.parentId === ancestor) return true
    n = sheet.nodes[n.parentId]
  }
  return false
}
