import { create } from 'zustand'
import { temporal } from 'zundo'
import type {
  Appearance, BranchLayout, StructureId, MapFile, MapSettings, NodeItem, NodeStyle, Relationship, Sheet, Summary, TaskInfo,
} from '../model/types'
import { blankSheet, defaultSettings, depthOf, descendants, fileForMode, isAncestor, normalizeFile, sampleFile, blankFile, uid } from '../model/defaults'
import { markerGroupOf } from '../markers/markers'
import { isCheckItem, isDone } from '../model/checklist'
import type { Preset } from '../model/presets'
import { themeById } from '../model/themes'
import { getCurrentLayout } from '../layout/current'

export type InspectorTab = 'style' | 'pitch' | 'map'

/** App-wide preferences (Settings window). Kept on this device, not in map files. */
export interface Prefs {
  appearanceMode: 'light' | 'dark' | 'system'
  autoUpdate: boolean
  reopenLast: boolean
  zoom: 'fit' | '0.75' | '1' | '1.25'
  newMapUsesLast: boolean
  floatingToolbar: boolean
  addButtons: boolean
  spellcheck: boolean
  /** Right-click on empty canvas: a menu, or straight to a new central topic. */
  rightClick: 'menu' | 'topic'
  pitchTheme: 'noir' | 'paper' | 'colour'
  pitchAspect: 'auto' | '16:9' | '4:3'
  pitchDelivery: 'one' | 'breadth' | 'all'
  /** Pitch and Zen mode take over the whole screen. */
  fullscreen: boolean
  /** The app's icon while it's open. Blue is the one it is installed with. */
  icon: 'blue' | 'light'
}
export const DEFAULT_PREFS: Prefs = {
  appearanceMode: 'light',
  autoUpdate: true,
  reopenLast: true,
  zoom: 'fit',
  newMapUsesLast: true,
  floatingToolbar: true,
  addButtons: true,
  spellcheck: false,
  rightClick: 'menu',
  pitchTheme: 'noir',
  pitchAspect: 'auto',
  pitchDelivery: 'one',
  fullscreen: true,
  icon: 'blue',
}
/** The picture of each app icon, for inside the window. */
export const ICON_PICTURES: Record<Prefs['icon'], string> = { blue: './noda-icon.png', light: './noda-icon-light.png' }
export type PanelKind = 'format' | 'markers'

export interface EditState {
  kind: 'node' | 'summary' | 'rel'
  id: string
  text: string
  original: string
}

interface UIState {
  selectedIds: string[]
  extraSel: { kind: 'rel' | 'summary'; id: string } | null
  editing: EditState | null
  inspectorOpen: boolean
  inspectorTab: InspectorTab
  panel: PanelKind
  markerTab: 'marker' | 'sticker'
  relMode: { from: string } | null
  pitchOpen: boolean
  /** The outline: the map as a full-page document. */
  outlineOpen: boolean
  filePath: string | null
  dirty: boolean
  appearance: Appearance
  toast: string | null
  zen: boolean
  prefs: Prefs
  settingsOpen: boolean
  /** The New Map window. */
  newMapOpen: boolean
  /** The Home screen: recent maps. */
  homeOpen: boolean
  /** Maps opened or saved lately, newest first (desktop paths). */
  recent: string[]
  /** An open "save changes first?" question, answered by the SavePrompt. */
  savePrompt: { title: string; action: string; resolve: (choice: 'save' | 'discard' | 'cancel') => void } | null
  resizing: { id: string; width: number } | null
  fitRequest: number
  focusRequest: { id: string; n: number } | null
}

interface Actions {
  // selection & UI
  select: (ids: string[], additive?: boolean) => void
  selectExtra: (sel: UIState['extraSel']) => void
  clearSelection: () => void
  setUI: (p: Partial<UIState>) => void
  setPrefs: (p: Partial<Prefs>) => void
  showToast: (msg: string) => void
  requestFit: () => void
  // editing
  startEdit: (id: string, kind?: EditState['kind'], selectAll?: boolean) => void
  setDraft: (text: string) => void
  commitEdit: () => void
  cancelEdit: () => void
  // structure edits
  addChild: (parentId?: string) => string | null
  addSibling: (id?: string, before?: boolean) => string | null
  deleteSelected: () => void
  deleteNodes: (ids: string[]) => void
  toggleCollapse: (id: string) => void
  setCollapsedAll: (collapsed: boolean) => void
  moveNode: (id: string, newParentId: string, index?: number) => void
  /** Move several topics (one undo step) so they sit side by side under newParentId. */
  moveNodes: (ids: string[], newParentId: string, index?: number) => void
  moveAmongSiblings: (id: string, delta: number) => void
  setText: (id: string, text: string) => void
  updateStyle: (ids: string[], patch: Partial<NodeStyle>, key?: string) => void
  resetStyle: (ids: string[]) => void
  setBranchLayout: (ids: string[], layout: BranchLayout | undefined) => void
  toggleMarker: (ids: string[], markerId: string) => void
  setSticker: (ids: string[], sticker: string | undefined) => void
  /** Turn topics into checklists (or back). */
  setChecklist: (ids: string[], on: boolean) => void
  /** Tick / untick checklist items. A checklist item that is itself a checklist ticks its whole list. */
  toggleDone: (ids: string[]) => void
  // overlays
  startRelationship: () => void
  finishRelationship: (to: string) => void
  updateRelationship: (id: string, patch: Partial<Relationship>) => void
  deleteRelationship: (id: string) => void
  addSummary: () => void
  /** Outline the selected sibling topics (or a whole tree) with a boundary; again on the same topics removes it. */
  toggleBoundary: () => void
  removeBoundariesOf: (id: string) => void
  setLabels: (ids: string[], labels: string[]) => void
  setTask: (ids: string[], task: TaskInfo | undefined) => void
  addCentralTopic: (at?: { x: number; y: number }) => void
  setFloatingPos: (id: string, x: number, y: number) => void
  setFloatingPositions: (moves: { id: string; x: number; y: number }[]) => void
  /** Free positioning: shift topics (with their branches) by dx, dy. One undo step. */
  nudgeNodes: (moves: { id: string; dx: number; dy: number }[]) => void
  /** Put topics back in their automatic spot (all topics when no ids given). */
  resetPositions: (ids?: string[]) => void
  toggleZen: () => void
  updateSummary: (id: string, patch: Partial<Summary>) => void
  deleteSummary: (id: string) => void
  // clipboard
  copySelection: () => void
  cutSelection: () => void
  paste: () => void
  /** Paste from the system clipboard: topics copied in Noda come back as they were; any other text
   *  becomes one topic per line. */
  pasteFrom: (text: string) => void
  // map settings
  updateSettings: (patch: Partial<MapSettings>, key?: string) => void
  applyTheme: (themeId: string) => void
  /** Switch light/dark; the map's theme follows so its background always matches. */
  setAppearance: (appearance: Appearance) => void
  // sheets & files
  addSheet: () => void
  switchSheet: (id: string) => void
  renameSheet: (id: string, title: string) => void
  deleteSheet: (id: string) => void
  setTitle: (title: string) => void
  newFile: (preset?: StructureId | Preset) => void
  /** Switch the map to a layout-gallery tile: structure, line style and topic look together. */
  applyPreset: (preset: Preset) => void
  forgetRecent: (path: string) => void
  loadFile: (raw: unknown, path: string | null) => void
  markSaved: (path: string | null, title?: string) => void
}

export type Store = UIState & Actions & { file: MapFile }

// ---------- undo coalescing (e.g. dragging a colour slider = one undo step) ----------
let pendingKey: string | null = null
let lastKey: string | null = null
let lastTime = 0

// ---------- helpers ----------
export const activeSheet = (file: MapFile): Sheet => file.sheets.find((s) => s.id === file.activeSheetId) ?? file.sheets[0]

const AUTOSAVE_KEY = 'loommap:autosave:v1'
const PREFS_KEY = 'loommap:prefs:v1'

function loadInitial(reopenLast: boolean): { file: MapFile; path: string | null } {
  if (!reopenLast) return { file: blankFile(), path: null }
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      return { file: normalizeFile(parsed.file), path: parsed.path ?? null }
    }
  } catch {
    /* ignore corrupt autosave */
  }
  return { file: sampleFile(), path: null }
}

function loadPrefs(): { appearance: Appearance; inspectorOpen: boolean; prefs: Prefs; recent: string[] } {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}')
    const prefs: Prefs = { ...DEFAULT_PREFS, ...(p.prefs ?? {}) }
    let appearance: Appearance = p.appearance === 'dark' ? 'dark' : 'light'
    if (prefs.appearanceMode === 'system') appearance = systemDark() ? 'dark' : 'light'
    const recent = Array.isArray(p.recent) ? p.recent.filter((x: unknown) => typeof x === 'string').slice(0, 10) : []
    return { appearance, inspectorOpen: p.inspectorOpen !== false, prefs, recent }
  } catch {
    return { appearance: 'light', inspectorOpen: true, prefs: { ...DEFAULT_PREFS }, recent: [] }
  }
}
/** Puts a path at the top of the recent list (no repeats, at most 10). */
const withRecent = (list: string[], path: string) => [path, ...list.filter((p) => p !== path)].slice(0, 10)
const systemDark = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches

let clipboard: { nodes: NodeItem[]; roots: string[]; text: string } | null = null
const sameText = (a: string, b: string) => a.replace(/\r\n?/g, '\n').trim() === b.replace(/\r\n?/g, '\n').trim()

const prefs = loadPrefs()
const initial = loadInitial(prefs.prefs.reopenLast)

export const useStore = create<Store>()(
  temporal(
    (set, get) => {
      /** Immutable update of the active sheet. Returns whatever fn returns. */
      const mutate = <T,>(fn: (sheet: Sheet) => T, key: string | null = null): T => {
        const file = get().file
        const sheet = structuredClone(activeSheet(file))
        const result = fn(sheet)
        pendingKey = key
        set({
          file: { ...file, sheets: file.sheets.map((s) => (s.id === sheet.id ? sheet : s)) },
          dirty: true,
        })
        pendingKey = null
        return result
      }

      const newNode = (sheet: Sheet, parentId: string): NodeItem => {
        const depth = depthOf(sheet, parentId) + 1
        const n: NodeItem = { id: uid(), text: depth === 1 ? 'Main Topic' : 'Subtopic', parentId, children: [] }
        sheet.nodes[n.id] = n
        return n
      }

      const removeSubtree = (sheet: Sheet, id: string) => {
        const node = sheet.nodes[id]
        if (!node || id === sheet.rootId) return
        const all = [id, ...descendants(sheet, id)]
        if (node.parentId) {
          const parent = sheet.nodes[node.parentId]
          parent.children = parent.children.filter((c) => c !== id)
        } else {
          sheet.floating = (sheet.floating ?? []).filter((f) => f.id !== id)
        }
        all.forEach((nid) => delete sheet.nodes[nid])
        const gone = new Set(all)
        sheet.relationships = sheet.relationships.filter((r) => !gone.has(r.from) && !gone.has(r.to))
        sheet.summaries = sheet.summaries.filter((s) => !gone.has(s.fromId) && !gone.has(s.toId) && !gone.has(s.parentId))
      }

      return {
        file: fileForMode(initial.file, prefs.appearance === 'dark'),
        selectedIds: [],
        extraSel: null,
        editing: null,
        inspectorOpen: prefs.inspectorOpen,
        inspectorTab: 'map',
        panel: 'format',
        markerTab: 'marker',
        relMode: null,
        pitchOpen: false,
        outlineOpen: false,
        filePath: initial.path,
        dirty: false,
        appearance: prefs.appearance,
        toast: null,
        zen: false,
        prefs: prefs.prefs,
        settingsOpen: false,
        newMapOpen: false,
        homeOpen: false,
        recent: prefs.recent,
        savePrompt: null,
        resizing: null,
        fitRequest: 0,
        focusRequest: null,

        // ---------- selection ----------
        select: (ids, additive = false) => {
          const cur = get().selectedIds
          let next = ids
          if (additive) {
            const s = new Set(cur)
            ids.forEach((id) => (s.has(id) ? s.delete(id) : s.add(id)))
            next = [...s]
          }
          set({ selectedIds: next, extraSel: null, inspectorTab: next.length && get().inspectorTab === 'map' ? 'style' : get().inspectorTab })
        },
        selectExtra: (sel) => set({ extraSel: sel, selectedIds: [] }),
        clearSelection: () =>
          set({ selectedIds: [], extraSel: null, relMode: null, inspectorTab: get().inspectorTab === 'style' ? 'map' : get().inspectorTab }),
        setUI: (p) => set(p),
        setPrefs: (patch) => {
          const prefs = { ...get().prefs, ...patch }
          set({ prefs })
          if (patch.appearanceMode) {
            const want = patch.appearanceMode === 'system' ? (systemDark() ? 'dark' : 'light') : patch.appearanceMode
            if (want !== get().appearance) get().setAppearance(want)
          }
        },
        showToast: (msg) => {
          set({ toast: msg })
          window.setTimeout(() => get().toast === msg && set({ toast: null }), 2600)
        },
        requestFit: () => set({ fitRequest: get().fitRequest + 1 }),

        // ---------- editing ----------
        startEdit: (id, kind = 'node') => {
          const sheet = activeSheet(get().file)
          let text = ''
          if (kind === 'node') text = sheet.nodes[id]?.text ?? ''
          if (kind === 'summary') text = sheet.summaries.find((s) => s.id === id)?.text ?? ''
          if (kind === 'rel') text = sheet.relationships.find((r) => r.id === id)?.label ?? ''
          if (kind === 'node' && !sheet.nodes[id]) return
          set({ editing: { kind, id, text, original: text } })
        },
        setDraft: (text) => {
          const e = get().editing
          if (e) set({ editing: { ...e, text } })
        },
        commitEdit: () => {
          const e = get().editing
          if (!e) return
          set({ editing: null })
          const text = e.kind === 'rel' ? e.text.trim() : e.text.trim() || e.original || 'Topic'
          if (text === e.original) return
          if (e.kind === 'node') get().setText(e.id, text)
          if (e.kind === 'summary') get().updateSummary(e.id, { text })
          if (e.kind === 'rel') get().updateRelationship(e.id, { label: text })
        },
        cancelEdit: () => set({ editing: null }),

        // ---------- structure ----------
        addChild: (parentId) => {
          const pid = parentId ?? get().selectedIds[0] ?? activeSheet(get().file).rootId
          if (!activeSheet(get().file).nodes[pid]) return null
          get().commitEdit()
          const id = mutate((sheet) => {
            const parent = sheet.nodes[pid]
            parent.collapsed = false
            const n = newNode(sheet, pid)
            parent.children.push(n.id)
            return n.id
          })
          set({ selectedIds: [id], extraSel: null })
          get().startEdit(id)
          set({ focusRequest: { id, n: Date.now() } })
          return id
        },
        addSibling: (id, before = false) => {
          const sid = id ?? get().selectedIds[0]
          const sheet0 = activeSheet(get().file)
          if (!sid || !sheet0.nodes[sid]) return null
          if (!sheet0.nodes[sid].parentId) return get().addChild(sid)
          get().commitEdit()
          const nid = mutate((sheet) => {
            const parent = sheet.nodes[sheet.nodes[sid].parentId!]
            const n = newNode(sheet, parent.id)
            const idx = parent.children.indexOf(sid)
            parent.children.splice(before ? idx : idx + 1, 0, n.id)
            return n.id
          })
          set({ selectedIds: [nid], extraSel: null })
          get().startEdit(nid)
          set({ focusRequest: { id: nid, n: Date.now() } })
          return nid
        },
        deleteSelected: () => {
          const { extraSel, selectedIds } = get()
          if (extraSel?.kind === 'rel') return get().deleteRelationship(extraSel.id)
          if (extraSel?.kind === 'summary') return get().deleteSummary(extraSel.id)
          get().deleteNodes(selectedIds)
        },
        deleteNodes: (ids) => {
          const sheet0 = activeSheet(get().file)
          const targets = ids.filter((id) => sheet0.nodes[id] && id !== sheet0.rootId)
          if (!targets.length) {
            if (ids.includes(sheet0.rootId)) get().showToast('The main central topic can’t be deleted')
            return
          }
          // choose what to select afterwards
          const first = sheet0.nodes[targets[0]]
          let nextSel = sheet0.rootId
          if (first.parentId) {
            const siblings = sheet0.nodes[first.parentId].children
            const idx = siblings.indexOf(first.id)
            const remaining = siblings.filter((s) => !targets.includes(s))
            nextSel = remaining[Math.min(idx, remaining.length - 1)] ?? first.parentId
          }
          mutate((sheet) => targets.forEach((id) => removeSubtree(sheet, id)))
          const after = activeSheet(get().file)
          set({ selectedIds: after.nodes[nextSel] ? [nextSel] : [after.rootId], editing: null })
        },
        toggleCollapse: (id) =>
          mutate((sheet) => {
            const n = sheet.nodes[id]
            if (n && n.children.length) n.collapsed = !n.collapsed
          }),
        setCollapsedAll: (collapsed) =>
          mutate((sheet) => {
            Object.values(sheet.nodes).forEach((n) => {
              if (n.parentId && n.children.length) n.collapsed = collapsed
            })
          }),
        moveNode: (id, newParentId, index) => get().moveNodes([id], newParentId, index),
        moveNodes: (ids, newParentId, index) => {
          const sheet0 = activeSheet(get().file)
          if (!sheet0.nodes[newParentId]) return
          const moving = new Set(ids)
          const hasMovingAncestor = (id: string) => {
            for (let p = sheet0.nodes[id]?.parentId; p; p = sheet0.nodes[p]?.parentId) if (moving.has(p)) return true
            return false
          }
          // topics inside another moving topic simply travel along with it
          const list = ids.filter(
            (id) =>
              sheet0.nodes[id] &&
              id !== sheet0.rootId &&
              id !== newParentId &&
              !isAncestor(sheet0, id, newParentId) &&
              !hasMovingAncestor(id),
          )
          if (!list.length) return
          mutate((sheet) => {
            for (const id of list) {
              const n = sheet.nodes[id]
              if (n.parentId) {
                const oldParent = sheet.nodes[n.parentId]
                oldParent.children = oldParent.children.filter((c) => c !== id)
              } else {
                // an extra central topic joins a tree and becomes a normal branch
                sheet.floating = (sheet.floating ?? []).filter((f) => f.id !== id)
              }
              n.parentId = newParentId
              // a free-placed topic starts fresh in its new home
              delete n.offset
            }
            const np = sheet.nodes[newParentId]
            np.collapsed = false
            const i = index === undefined ? np.children.length : Math.max(0, Math.min(index, np.children.length))
            np.children.splice(i, 0, ...list)
            // summaries that referenced a moved topic in its old range are dropped
            const gone = new Set(list)
            sheet.summaries = sheet.summaries.filter((s) => !gone.has(s.fromId) && !gone.has(s.toId))
          })
        },
        moveAmongSiblings: (id, delta) =>
          mutate((sheet) => {
            const n = sheet.nodes[id]
            if (!n?.parentId) return
            const kids = sheet.nodes[n.parentId].children
            const i = kids.indexOf(id)
            const j = Math.max(0, Math.min(kids.length - 1, i + delta))
            if (i === j) return
            kids.splice(i, 1)
            kids.splice(j, 0, id)
          }),
        setText: (id, text) =>
          mutate((sheet) => {
            if (sheet.nodes[id]) sheet.nodes[id].text = text
          }),
        updateStyle: (ids, patch, key) =>
          mutate((sheet) => {
            ids.forEach((id) => {
              const n = sheet.nodes[id]
              if (!n) return
              const style: NodeStyle = { ...(n.style ?? {}), ...patch }
              ;(Object.keys(style) as (keyof NodeStyle)[]).forEach((k) => style[k] === undefined && delete style[k])
              n.style = style
            })
          }, key ? `style:${ids.join(',')}:${key}` : null),
        resetStyle: (ids) =>
          mutate((sheet) => {
            ids.forEach((id) => sheet.nodes[id] && delete sheet.nodes[id].style)
          }),
        setBranchLayout: (ids, layout) =>
          mutate((sheet) => {
            ids.forEach((id) => {
              const n = sheet.nodes[id]
              if (!n) return
              if (layout) n.layout = layout
              else delete n.layout
            })
          }),
        toggleMarker: (ids, markerId) => {
          if (!ids.length) return get().showToast('Select a topic first')
          mutate((sheet) => {
            const group = markerGroupOf(markerId)
            const firstHas = sheet.nodes[ids[0]]?.markers?.includes(markerId)
            ids.forEach((id) => {
              const n = sheet.nodes[id]
              if (!n) return
              const rest = (n.markers ?? []).filter((m) => markerGroupOf(m) !== group)
              n.markers = firstHas ? rest : [...rest, markerId]
            })
          })
        },
        setSticker: (ids, sticker) => {
          if (!ids.length) return get().showToast('Select a topic first')
          mutate((sheet) => {
            ids.forEach((id) => {
              const n = sheet.nodes[id]
              if (!n) return
              if (sticker && n.sticker !== sticker) n.sticker = sticker
              else delete n.sticker
            })
          })
        },

        setChecklist: (ids, on) => {
          if (!ids.length) return get().showToast('Select a topic first')
          mutate((sheet) => {
            ids.forEach((id) => {
              const n = sheet.nodes[id]
              if (!n) return
              if (on) n.checklist = true
              else delete n.checklist
            })
          })
        },
        toggleDone: (ids) => {
          const sheet0 = activeSheet(get().file)
          const items = ids.filter((id) => isCheckItem(sheet0.nodes, id))
          if (!items.length) return
          const target = !isDone(sheet0.nodes, items[0])
          mutate((sheet) => {
            const setAll = (id: string) => {
              const n = sheet.nodes[id]
              if (!n) return
              if (n.checklist && n.children.length) n.children.forEach(setAll)
              else if (target) n.done = true
              else delete n.done
            }
            items.forEach(setAll)
          })
        },

        // ---------- overlays ----------
        startRelationship: () => {
          const from = get().selectedIds[0]
          if (!from) return get().showToast('Select a topic, then click Relationship')
          set({ relMode: { from } })
          get().showToast('Click another topic to connect it — Esc to cancel')
        },
        finishRelationship: (to) => {
          const rm = get().relMode
          set({ relMode: null, toast: null })
          if (!rm || rm.from === to) return
          const id = uid('r')
          mutate((sheet) => {
            sheet.relationships.push({ id, from: rm.from, to, label: '' })
          })
          set({ extraSel: { kind: 'rel', id }, selectedIds: [] })
        },
        updateRelationship: (id, patch) =>
          mutate((sheet) => {
            const r = sheet.relationships.find((x) => x.id === id)
            if (r) Object.assign(r, patch)
          }),
        deleteRelationship: (id) => {
          mutate((sheet) => {
            sheet.relationships = sheet.relationships.filter((r) => r.id !== id)
          })
          set({ extraSel: null })
        },
        addSummary: () => {
          const sheet0 = activeSheet(get().file)
          const sel = get().selectedIds.filter((id) => sheet0.nodes[id]?.parentId)
          if (!sel.length) return get().showToast('Select one or more sibling topics to summarise')
          const parentId = sheet0.nodes[sel[0]].parentId!
          if (sel.some((id) => sheet0.nodes[id].parentId !== parentId)) return get().showToast('A summary can only group siblings')
          const kids = sheet0.nodes[parentId].children
          const idxs = sel.map((id) => kids.indexOf(id)).sort((a, b) => a - b)
          const id = uid('sum')
          mutate((sheet) => {
            sheet.summaries.push({ id, parentId, fromId: kids[idxs[0]], toId: kids[idxs[idxs.length - 1]], text: 'Summary' })
          })
          set({ extraSel: { kind: 'summary', id }, selectedIds: [] })
          get().startEdit(id, 'summary')
        },
        toggleBoundary: () => {
          const sheet0 = activeSheet(get().file)
          const sel = get().selectedIds.filter((id) => sheet0.nodes[id])
          if (!sel.length) return get().showToast('Select the topics to group first')
          const parentId = sheet0.nodes[sel[0]].parentId
          if (sel.some((id) => sheet0.nodes[id].parentId !== parentId)) return get().showToast('A boundary groups topics side by side under the same topic')
          let fromId = sel[0]
          let toId = sel[0]
          if (parentId) {
            const kids = sheet0.nodes[parentId].children
            const idxs = sel.map((id) => kids.indexOf(id)).sort((a, b) => a - b)
            fromId = kids[idxs[0]]
            toId = kids[idxs[idxs.length - 1]]
          }
          const same = (sheet0.boundaries ?? []).find((b) => b.parentId === parentId && b.fromId === fromId && b.toId === toId)
          mutate((sheet) => {
            if (same) sheet.boundaries = (sheet.boundaries ?? []).filter((b) => b.id !== same.id)
            else sheet.boundaries = [...(sheet.boundaries ?? []), { id: uid('bd'), parentId, fromId, toId }]
          })
        },
        removeBoundariesOf: (id) =>
          mutate((sheet) => {
            sheet.boundaries = (sheet.boundaries ?? []).filter((b) => {
              if (b.parentId === null) return b.fromId !== id
              const kids = sheet.nodes[b.parentId]?.children ?? []
              const [i0, i1] = [kids.indexOf(b.fromId), kids.indexOf(b.toId)].sort((a, c) => a - c)
              const i = kids.indexOf(id)
              return !(i >= i0 && i <= i1)
            })
          }),
        setLabels: (ids, labels) =>
          mutate((sheet) => {
            ids.forEach((id) => {
              const n = sheet.nodes[id]
              if (!n) return
              const clean = [...new Set(labels.map((l) => l.trim()).filter(Boolean))]
              if (clean.length) n.labels = clean
              else delete n.labels
            })
          }),
        setTask: (ids, task) =>
          mutate((sheet) => {
            ids.forEach((id) => {
              const n = sheet.nodes[id]
              if (!n) return
              const t = task ? Object.fromEntries(Object.entries(task).filter(([, v]) => v !== undefined && v !== '')) : {}
              if (Object.keys(t).length) n.task = t as TaskInfo
              else delete n.task
            })
          }),
        addCentralTopic: (at) => {
          get().commitEdit()
          let pos = at
          if (!pos) {
            const b = getCurrentLayout()?.bounds
            pos = b && Number.isFinite(b.x1) ? { x: Math.round(b.x1 + 260), y: Math.round((b.y0 + b.y1) / 2) } : { x: 600, y: 0 }
          }
          const id = uid('root')
          mutate((sheet) => {
            sheet.nodes[id] = { id, text: 'Central Topic', parentId: null, children: [] }
            sheet.floating = [...(sheet.floating ?? []), { id, x: pos!.x, y: pos!.y }]
          })
          set({ selectedIds: [id], extraSel: null })
          get().startEdit(id)
          set({ focusRequest: { id, n: Date.now() } })
        },
        setFloatingPos: (id, x, y) => get().setFloatingPositions([{ id, x, y }]),
        applyPreset: (preset) => get().updateSettings({ structure: preset.structure, connector: preset.connector, look: preset.look }),
        nudgeNodes: (moves) =>
          mutate((sheet) => {
            for (const m of moves) {
              const n = sheet.nodes[m.id]
              if (!n?.parentId) continue
              const x = Math.round((n.offset?.x ?? 0) + m.dx)
              const y = Math.round((n.offset?.y ?? 0) + m.dy)
              if (x || y) n.offset = { x, y }
              else delete n.offset
            }
          }),
        resetPositions: (ids) =>
          mutate((sheet) => {
            const list = ids ?? Object.keys(sheet.nodes)
            list.forEach((id) => sheet.nodes[id] && delete sheet.nodes[id].offset)
          }),
        setFloatingPositions: (moves) =>
          mutate((sheet) => {
            const at = new Map(moves.map((m) => [m.id, m]))
            sheet.floating = (sheet.floating ?? []).map((f) => {
              const m = at.get(f.id)
              return m ? { ...f, x: Math.round(m.x), y: Math.round(m.y) } : f
            })
          }),
        toggleZen: () => {
          const zen = !get().zen
          set({ zen, outlineOpen: false })
          if (zen) get().showToast('Zen mode — press Esc to bring the tools back')
        },
        updateSummary: (id, patch) =>
          mutate((sheet) => {
            const s = sheet.summaries.find((x) => x.id === id)
            if (s) Object.assign(s, patch)
          }),
        deleteSummary: (id) => {
          mutate((sheet) => {
            sheet.summaries = sheet.summaries.filter((s) => s.id !== id)
          })
          set({ extraSel: null })
        },

        // ---------- clipboard ----------
        copySelection: () => {
          const sheet = activeSheet(get().file)
          const roots = get().selectedIds.filter((id) => sheet.nodes[id] && sheet.nodes[id].parentId)
          if (!roots.length) return
          const nodes: NodeItem[] = []
          roots.forEach((r) => [r, ...descendants(sheet, r)].forEach((id) => nodes.push(structuredClone(sheet.nodes[id]))))
          // also put the topics' text on the system clipboard, so they can be pasted into other apps;
          // pasting that same text back here brings the topics back with their styles
          const outline = (id: string, depth: number): string[] => [
            `${'\t'.repeat(depth)}${sheet.nodes[id].text.replace(/\s*\n\s*/g, ' ')}`,
            ...sheet.nodes[id].children.flatMap((c) => outline(c, depth + 1)),
          ]
          const text = roots.flatMap((r) => outline(r, 0)).join('\n')
          clipboard = { nodes, roots, text }
          void navigator.clipboard?.writeText(text).catch(() => {})
          get().showToast(`Copied ${roots.length} topic${roots.length > 1 ? 's' : ''}`)
        },
        cutSelection: () => {
          get().copySelection()
          get().deleteSelected()
        },
        pasteFrom: (text) => {
          if (!text.trim() || (clipboard && sameText(text, clipboard.text))) return get().paste()
          const lines = text.replace(/\r\n?/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean)
          if (!lines.length) return
          const target = get().selectedIds[0] ?? activeSheet(get().file).rootId
          const ids = lines.map(() => uid())
          mutate((sheet) => {
            const t = sheet.nodes[target] ?? sheet.nodes[sheet.rootId]
            lines.forEach((line, i) => {
              sheet.nodes[ids[i]] = { id: ids[i], text: line, parentId: t.id, children: [] }
            })
            t.children.push(...ids)
            t.collapsed = false
          })
          set({ selectedIds: ids, extraSel: null })
          if (lines.length > 1) get().showToast(`Pasted ${lines.length} topics`)
        },
        paste: () => {
          if (!clipboard) return
          const target = get().selectedIds[0] ?? activeSheet(get().file).rootId
          const clip = clipboard
          const newRoots = mutate((sheet) => {
            if (!sheet.nodes[target]) return [] as string[]
            const map = new Map<string, string>()
            clip.nodes.forEach((n) => map.set(n.id, uid()))
            clip.nodes.forEach((n) => {
              const id = map.get(n.id)!
              sheet.nodes[id] = {
                ...structuredClone(n),
                id,
                parentId: clip.roots.includes(n.id) ? target : map.get(n.parentId!)!,
                children: n.children.map((c) => map.get(c)!),
              }
            })
            const roots = clip.roots.map((r) => map.get(r)!)
            sheet.nodes[target].children.push(...roots)
            sheet.nodes[target].collapsed = false
            return roots
          })
          if (newRoots.length) set({ selectedIds: newRoots })
        },

        // ---------- settings ----------
        updateSettings: (patch, key) =>
          mutate((sheet) => {
            sheet.settings = { ...sheet.settings, ...patch }
          }, key ? `settings:${key}` : null),
        applyTheme: (themeId) => {
          const t = themeById(themeId)
          mutate((sheet) => {
            sheet.settings = { ...sheet.settings, themeId, paletteId: t.palette, font: t.font, background: undefined }
          })
          // picking a dark map theme in light mode (or the reverse) switches the app to match
          if (t.dark !== (get().appearance === 'dark')) get().setAppearance(t.dark ? 'dark' : 'light')
        },
        setAppearance: (appearance) => {
          const file = get().file
          const next = fileForMode(file, appearance === 'dark')
          if (next === file) return set({ appearance })
          // not an undo step of its own: undoing an edit shouldn't flip the canvas back to the other mode
          const history = useStore.temporal.getState()
          history.pause()
          set({ appearance, file: next })
          history.resume()
        },

        // ---------- sheets & files ----------
        addSheet: () => {
          const file = get().file
          const cur = activeSheet(file)
          const s = blankSheet(`Map ${file.sheets.length + 1}`, cur.settings.structure, cur.settings.themeId)
          set({ file: { ...file, sheets: [...file.sheets, s], activeSheetId: s.id }, selectedIds: [s.rootId], dirty: true })
          get().requestFit()
        },
        switchSheet: (id) => {
          const file = get().file
          if (file.activeSheetId === id) return
          set({ file: { ...file, activeSheetId: id }, selectedIds: [], extraSel: null, editing: null })
          get().requestFit()
        },
        renameSheet: (id, title) => {
          const file = get().file
          set({ file: { ...file, sheets: file.sheets.map((s) => (s.id === id ? { ...s, title } : s)) }, dirty: true })
        },
        deleteSheet: (id) => {
          const file = get().file
          if (file.sheets.length < 2) return get().showToast('A file needs at least one map')
          const sheets = file.sheets.filter((s) => s.id !== id)
          set({
            file: { ...file, sheets, activeSheetId: file.activeSheetId === id ? sheets[0].id : file.activeSheetId },
            selectedIds: [],
            dirty: true,
          })
          get().requestFit()
        },
        setTitle: (title) => set({ file: { ...get().file, title }, dirty: true }),
        newFile: (preset) => {
          const structure = typeof preset === 'string' ? preset : preset?.structure
          const f = blankFile()
          const sheet = activeSheet(f)
          const last = activeSheet(get().file).settings
          const pr = get().prefs
          if (pr.newMapUsesLast) {
            sheet.settings = { ...sheet.settings, structure: last.structure, themeId: last.themeId, paletteId: last.paletteId, font: last.font, connector: last.connector, rainbow: last.rainbow, lineWidth: last.lineWidth, dotGrid: last.dotGrid, background: last.background, look: last.look }
          } else {
            sheet.settings = { ...sheet.settings, themeId: last.themeId }
            const t = themeById(sheet.settings.themeId)
            sheet.settings.paletteId = t.palette
            sheet.settings.font = t.font
          }
          if (structure) {
            // A layout picked in the New Map window wins, with the connector that suits it.
            sheet.settings.structure = structure
            sheet.settings.connector = defaultSettings(structure).connector
          }
          if (preset && typeof preset !== 'string') {
            sheet.settings.connector = preset.connector
            sheet.settings.look = preset.look
          }
          sheet.settings.pitch = { ...sheet.settings.pitch, theme: pr.pitchTheme, aspect: pr.pitchAspect, delivery: pr.pitchDelivery }
          set({ homeOpen: false, file: fileForMode(f, get().appearance === 'dark'), filePath: null, dirty: false, selectedIds: [sheet.rootId], extraSel: null, editing: null })
          useStore.temporal.getState().clear()
          get().requestFit()
        },
        loadFile: (raw, path) => {
          const file = fileForMode(normalizeFile(raw), get().appearance === 'dark')
          set({ homeOpen: false, file, filePath: path, dirty: false, selectedIds: [], extraSel: null, editing: null, ...(path ? { recent: withRecent(get().recent, path) } : {}) })
          useStore.temporal.getState().clear()
          get().requestFit()
        },
        markSaved: (path, title) => set({ filePath: path, dirty: false, ...(title ? { file: { ...get().file, title } } : {}), ...(path ? { recent: withRecent(get().recent, path) } : {}) }),
        forgetRecent: (path) => set({ recent: get().recent.filter((p) => p !== path) }),
      }
    },
    {
      partialize: (s) => ({ file: s.file }),
      equality: (a, b) => a.file === b.file,
      limit: 200,
      handleSet: (handleSet) =>
        ((...args: unknown[]) => {
          const now = Date.now()
          if (pendingKey && pendingKey === lastKey && now - lastTime < 900) {
            lastTime = now
            return
          }
          lastKey = pendingKey
          lastTime = now
          ;(handleSet as (...a: unknown[]) => void)(...args)
        }) as never,
    },
  ),
)

// ---------- persistence: autosave to this device only ----------
let saveTimer: number | undefined
useStore.subscribe((s, prev) => {
  if (s.file !== prev.file || s.filePath !== prev.filePath) {
    window.clearTimeout(saveTimer)
    saveTimer = window.setTimeout(() => {
      try {
        localStorage.setItem(AUTOSAVE_KEY, JSON.stringify({ file: s.file, path: s.filePath }))
      } catch {
        /* storage full or unavailable */
      }
    }, 400)
  }
  if (s.appearance !== prev.appearance || s.inspectorOpen !== prev.inspectorOpen || s.prefs !== prev.prefs || s.recent !== prev.recent) {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ appearance: s.appearance, inspectorOpen: s.inspectorOpen, prefs: s.prefs, recent: s.recent }))
  }
})

// "Follow system" appearance: switch when the OS does.
window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', (e) => {
  const s = useStore.getState()
  if (s.prefs.appearanceMode !== 'system') return
  const want = e.matches ? 'dark' : 'light'
  if (want !== s.appearance) s.setAppearance(want)
})

/** Write the autosave right now (used before the app restarts to apply an update). */
export function flushAutosave() {
  window.clearTimeout(saveTimer)
  const s = useStore.getState()
  s.commitEdit()
  try {
    const now = useStore.getState()
    localStorage.setItem(AUTOSAVE_KEY, JSON.stringify({ file: now.file, path: now.filePath }))
  } catch {
    /* storage full or unavailable */
  }
}

export const useSheet = () => useStore((s) => activeSheet(s.file))
/** After undo/redo, drop selections that point at topics which no longer exist. */
function sanitizeSelection() {
  const s = useStore.getState()
  const sheet = activeSheet(s.file)
  const ids = s.selectedIds.filter((id) => sheet.nodes[id])
  const extra =
    s.extraSel &&
    ((s.extraSel.kind === 'rel' && sheet.relationships.some((r) => r.id === s.extraSel!.id)) ||
      (s.extraSel.kind === 'summary' && sheet.summaries.some((x) => x.id === s.extraSel!.id)))
      ? s.extraSel
      : null
  useStore.setState({ selectedIds: ids, extraSel: extra, editing: null, dirty: true })
}
/** After undo/redo (e.g. of a theme pick), light/dark mode follows the map so they keep matching. */
function syncAppearanceToMap() {
  const s = useStore.getState()
  const dark = themeById(activeSheet(s.file).settings.themeId).dark
  if (dark !== (s.appearance === 'dark')) s.setAppearance(dark ? 'dark' : 'light')
}
export const undo = () => {
  useStore.getState().commitEdit()
  useStore.temporal.getState().undo()
  sanitizeSelection()
  syncAppearanceToMap()
}
export const redo = () => {
  useStore.temporal.getState().redo()
  sanitizeSelection()
  syncAppearanceToMap()
}
