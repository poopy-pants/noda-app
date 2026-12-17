import type { Preset } from '../model/presets'
import { useStore, activeSheet } from '../store/store'
import type { StructureId } from '../model/types'
import { openTextFile, saveTextFile, saveBinaryFile, baseName, isTauri } from './fileService'
import { layoutToSvg, sheetToMarkdown, svgToPng } from './exporters'
import { getCurrentLayout } from '../layout/current'
import { computeLayout } from '../layout/engine'

const safeName = (s: string) => s.replace(/[\\/:*?"<>|]+/g, '-').trim() || 'Mind Map'
/** Noda's own map file: JSON inside, with its own extension so it isn't mistaken for any other JSON.
 *  Older maps saved as .json still open. */
export const MAP_EXT = 'noda'
export const stripMapExt = (name: string) => name.replace(/\.(noda|json)$/i, '')

export async function saveMap(saveAs = false): Promise<boolean> {
  const st = useStore.getState()
  st.commitEdit()
  const file = useStore.getState().file
  try {
    const path = await saveTextFile(JSON.stringify(file, null, 2), {
      defaultName: safeName(file.title),
      ext: MAP_EXT,
      filterName: 'Noda map',
      path: saveAs ? null : st.filePath,
    })
    if (!path) return false
    if (path === 'download') {
      st.markSaved(null)
      st.showToast('Map downloaded')
    } else {
      const title = stripMapExt(baseName(path))
      st.markSaved(path, title)
      st.showToast('Saved')
    }
    return true
  } catch (e) {
    st.showToast(`Couldn’t save: ${(e as Error).message}`)
    return false
  }
}

/**
 * Before the open map is replaced: if it has unsaved changes, ask Save / Don't save / Cancel.
 * Resolves true when it's fine to go ahead.
 */
export async function confirmLeave(action: string): Promise<boolean> {
  const st = useStore.getState()
  if (!st.dirty) return true
  const choice = await new Promise<'save' | 'discard' | 'cancel'>((resolve) =>
    useStore.setState({ savePrompt: { title: st.file.title, action, resolve } }),
  )
  useStore.setState({ savePrompt: null })
  if (choice === 'cancel') return false
  if (choice === 'discard') return true
  return saveMap()
}

export async function openMap() {
  const st = useStore.getState()
  if (!(await confirmLeave('opening another map'))) return
  try {
    const opened = await openTextFile([MAP_EXT, 'json'], 'Noda map')
    if (!opened) return
    const raw = JSON.parse(opened.text)
    st.loadFile({ ...raw, title: raw.title ?? stripMapExt(opened.name) }, opened.path)
    st.showToast(`Opened ${opened.name}`)
  } catch (e) {
    st.showToast(`Couldn’t open that file: ${(e as Error).message}`)
  }
}

/** Opens a map Noda was handed by the system (a double-clicked .noda file). */
export async function openMapAt(path: string, fromRecent = false) {
  const st = useStore.getState()
  if (st.filePath === path && !st.dirty) return
  if (!(await confirmLeave('opening another map'))) return
  try {
    const { readTextFile } = await import('@tauri-apps/plugin-fs')
    const raw = JSON.parse(await readTextFile(path))
    st.loadFile({ ...raw, title: raw.title ?? stripMapExt(baseName(path)) }, path)
    st.showToast(`Opened ${baseName(path)}`)
  } catch (e) {
    if (fromRecent) {
      st.forgetRecent(path)
      st.showToast(`${baseName(path)} isn’t there any more, so it’s been taken off Recent`)
    } else st.showToast(`Couldn’t open that file: ${(e as Error).message}`)
  }
}

/** Listens for maps double-clicked in Finder/Explorer, including the one that launched Noda. */
export async function watchOpenedFiles() {
  if (!isTauri()) return
  const { invoke } = await import('@tauri-apps/api/core')
  const { listen } = await import('@tauri-apps/api/event')
  const drain = async () => {
    const paths = await invoke<string[]>('take_opened_files').catch(() => [])
    if (paths.length) await openMapAt(paths[paths.length - 1])
  }
  await listen('open-map', () => void drain())
  await drain()
}

export async function exportMap(kind: 'png' | 'svg' | 'md') {
  const st = useStore.getState()
  st.commitEdit()
  const sheet = activeSheet(useStore.getState().file)
  const name = safeName(`${useStore.getState().file.title} - ${sheet.title}`)
  try {
    if (kind === 'md') {
      const r = await saveTextFile(sheetToMarkdown(sheet), { defaultName: name, ext: 'md', filterName: 'Markdown' })
      if (r) st.showToast('Exported Markdown')
      return
    }
    const layout = getCurrentLayout() ?? computeLayout(sheet)
    const { svg, width, height } = layoutToSvg(layout)
    if (kind === 'svg') {
      const r = await saveTextFile(svg, { defaultName: name, ext: 'svg', filterName: 'SVG image' })
      if (r) st.showToast('Exported SVG')
      return
    }
    const png = await svgToPng(svg, width, height, 2)
    const r = await saveBinaryFile(png, { defaultName: name, ext: 'png', filterName: 'PNG image' })
    if (r) st.showToast('Exported PNG')
  } catch (e) {
    st.showToast(`Export failed: ${(e as Error).message}`)
  }
}

/** Opens the New Map window (layouts to start from, and recent maps). */
export function newMap() {
  useStore.getState().setUI({ newMapOpen: true, settingsOpen: false })
}

/** Starts a fresh map in the chosen layout, asking about unsaved changes first. */
export async function createMap(preset?: StructureId | Preset) {
  useStore.getState().setUI({ newMapOpen: false })
  if (!(await confirmLeave('starting a new map'))) return
  useStore.getState().newFile(preset)
}

/** The Mac menu bar's File and Noda menus send their choices here. */
export async function watchMenu() {
  if (!isTauri()) return
  const { listen } = await import('@tauri-apps/api/event')
  await listen<string>('menu', (e) => {
    const st = useStore.getState()
    switch (e.payload) {
      case 'new': return newMap()
      case 'open': return void openMap()
      case 'save': return void saveMap()
      case 'save-as': return void saveMap(true)
      case 'export-png': return void exportMap('png')
      case 'export-svg': return void exportMap('svg')
      case 'export-md': return void exportMap('md')
      case 'settings': return st.setUI({ settingsOpen: true })
    }
  })
}
