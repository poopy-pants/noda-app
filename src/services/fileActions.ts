import { useStore, activeSheet } from '../store/store'
import { openTextFile, saveTextFile, saveBinaryFile, baseName, isTauri } from './fileService'
import { layoutToSvg, sheetToMarkdown, svgToPng } from './exporters'
import { getCurrentLayout } from '../layout/current'
import { computeLayout } from '../layout/engine'

const safeName = (s: string) => s.replace(/[\\/:*?"<>|]+/g, '-').trim() || 'Mind Map'

export async function saveMap(saveAs = false) {
  const st = useStore.getState()
  st.commitEdit()
  const file = useStore.getState().file
  try {
    const path = await saveTextFile(JSON.stringify(file, null, 2), {
      defaultName: safeName(file.title),
      ext: 'json',
      filterName: 'Noda JSON',
      path: saveAs ? null : st.filePath,
    })
    if (!path) return
    if (path === 'download') {
      st.markSaved(null)
      st.showToast('Map downloaded as JSON')
    } else {
      const title = baseName(path).replace(/\.json$/i, '')
      st.markSaved(path, title)
      st.showToast('Saved')
    }
  } catch (e) {
    st.showToast(`Couldn’t save: ${(e as Error).message}`)
  }
}

export async function openMap() {
  const st = useStore.getState()
  try {
    const opened = await openTextFile(['json'], 'Noda JSON')
    if (!opened) return
    const raw = JSON.parse(opened.text)
    st.loadFile({ ...raw, title: raw.title ?? opened.name.replace(/\.json$/i, '') }, opened.path)
    st.showToast(`Opened ${opened.name}`)
  } catch (e) {
    st.showToast(`Couldn’t open that file: ${(e as Error).message}`)
  }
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

export async function newMap() {
  const st = useStore.getState()
  if (st.dirty) {
    const msg = 'Start a new map? Unsaved changes in this one will be lost.'
    let ok: boolean
    if (isTauri()) {
      const { ask } = await import('@tauri-apps/plugin-dialog')
      ok = await ask(msg, { title: 'New map', kind: 'warning' })
    } else ok = window.confirm(msg)
    if (!ok) return
  }
  st.newFile()
}
