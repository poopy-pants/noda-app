import { useEffect } from 'react'
import { useReactFlow } from '@xyflow/react'
import { useStore, activeSheet, undo, redo } from '../store/store'
import { neighbor } from '../layout/current'
import { exportMap, newMap, openMap, saveMap } from '../services/fileActions'

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)

/**
 * Pasting: the browser's own paste event carries the clipboard text without asking, so that's used
 * when it arrives. If it doesn't (nothing editable has focus), read the clipboard directly instead.
 */
let pasteWaiting = false
export function pasteSoon() {
  pasteWaiting = true
  window.setTimeout(async () => {
    if (!pasteWaiting) return
    pasteWaiting = false
    let text = ''
    try {
      text = (await navigator.clipboard?.readText()) ?? ''
    } catch {
      /* no access: fall back to topics copied in Noda */
    }
    useStore.getState().pasteFrom(text)
  }, 60)
}
if (typeof document !== 'undefined')
  document.addEventListener('paste', (e) => {
    if (isTyping(e.target)) return
    const st = useStore.getState()
    if (st.editing || st.pitchOpen || st.settingsOpen || st.newMapOpen || st.homeOpen || st.outlineOpen) return
    e.preventDefault()
    pasteWaiting = false
    st.pasteFrom(e.clipboardData?.getData('text/plain') ?? '')
  })

/** CmdOrCtrl keyboard model: metaKey on macOS, ctrlKey on Windows/Linux. */
export function useKeyboard() {
  const rf = useReactFlow()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const st = useStore.getState()
      if (st.pitchOpen) return
      const mod = e.metaKey || e.ctrlKey
      const key = e.key
      const lower = key.toLowerCase()

      // File shortcuts work everywhere, even while typing
      if (mod && lower === 's') {
        e.preventDefault()
        saveMap(e.shiftKey)
        return
      }
      if (mod && key === ',') {
        e.preventDefault()
        st.setUI({ settingsOpen: !st.settingsOpen })
        return
      }
      // Home: ⇧⌘H opens or closes it
      if (mod && e.shiftKey && lower === 'h') {
        e.preventDefault()
        st.setUI({ homeOpen: !st.homeOpen })
        return
      }
      if (st.settingsOpen || st.newMapOpen || st.savePrompt) return
      if (mod && lower === 'o') {
        e.preventDefault()
        openMap()
        return
      }
      if (isTyping(e.target)) return
      // the canvas shortcuts don't apply while Home is showing (⌘N still works below)
      if ((st.homeOpen || st.outlineOpen) && !(mod && lower === 'n')) return

      if (mod) {
        if (lower === 'z') {
          e.preventDefault()
          if (e.shiftKey) redo()
          else undo()
        } else if (lower === 'y') {
          e.preventDefault()
          redo()
        } else if (lower === 'c') st.copySelection()
        else if (lower === 'x') st.cutSelection()
        else if (lower === 'v') pasteSoon()
        else if (key === '=' || key === '+') {
          e.preventDefault()
          rf.zoomIn({ duration: 150 })
        } else if (key === '-') {
          e.preventDefault()
          rf.zoomOut({ duration: 150 })
        } else if (key === '0') {
          e.preventDefault()
          st.requestFit()
        } else if (lower === 'b' && st.selectedIds.length) {
          e.preventDefault()
          const sheet = activeSheet(st.file)
          const cur = sheet.nodes[st.selectedIds[0]]?.style?.bold
          st.updateStyle(st.selectedIds, { bold: !cur })
        } else if (lower === 'i' && st.selectedIds.length) {
          e.preventDefault()
          const sheet = activeSheet(st.file)
          const cur = sheet.nodes[st.selectedIds[0]]?.style?.italic
          st.updateStyle(st.selectedIds, { italic: !cur })
        } else if (key === '/' && st.selectedIds.length) {
          e.preventDefault()
          st.selectedIds.forEach((id) => st.toggleCollapse(id))
        } else if (lower === 'e') {
          e.preventDefault()
          exportMap('png')
        } else if (lower === 'f' && e.shiftKey) {
          e.preventDefault()
          st.toggleZen()
        } else if (key === 'Enter' && !e.shiftKey && st.selectedIds.length) {
          // tick / untick checklist items
          e.preventDefault()
          st.toggleDone(st.selectedIds)
        } else if (lower === 'l' && !e.shiftKey && st.selectedIds.length) {
          // make the selected topic a checklist (or back)
          e.preventDefault()
          const sheet = activeSheet(st.file)
          st.setChecklist(st.selectedIds, !sheet.nodes[st.selectedIds[0]]?.checklist)
        } else if (key === 'Enter' && e.shiftKey) {
          e.preventDefault()
          st.addCentralTopic()
        } else if (lower === 'n') {
          e.preventDefault()
          newMap()
        }
        return
      }

      const sheet = activeSheet(st.file)
      const sel = st.selectedIds.filter((id) => sheet.nodes[id])
      const primary = sel[0]

      if (key === 'Escape') {
        if (st.relMode) st.setUI({ relMode: null, toast: null })
        else if (st.zen) st.setUI({ zen: false, toast: null })
        else st.clearSelection()
        return
      }
      if (key === 'Tab') {
        e.preventDefault()
        st.addChild(primary ?? sheet.rootId)
        return
      }
      // Enter adds a topic after the selected one (Shift+Enter adds it before)
      if (key === 'Enter') {
        e.preventDefault()
        if (st.extraSel?.kind === 'summary') return st.startEdit(st.extraSel.id, 'summary')
        if (st.extraSel?.kind === 'rel') return st.startEdit(st.extraSel.id, 'rel')
        if (primary) st.addSibling(primary, e.shiftKey)
        else st.select([sheet.rootId])
        return
      }
      // Space or F2 edits the selected topic
      if (key === 'F2' || key === ' ') {
        e.preventDefault()
        if (primary) st.startEdit(primary)
        else if (st.extraSel) st.startEdit(st.extraSel.id, st.extraSel.kind)
        return
      }
      if (key === 'Delete' || key === 'Backspace') {
        e.preventDefault()
        st.deleteSelected()
        return
      }
      if (key.startsWith('Arrow')) {
        e.preventDefault()
        if (!primary) {
          st.select([sheet.rootId])
          return
        }
        if (e.altKey && (key === 'ArrowUp' || key === 'ArrowDown')) {
          st.moveAmongSiblings(primary, key === 'ArrowUp' ? -1 : 1)
          return
        }
        const next = neighbor(primary, key)
        if (next) st.select([next], e.shiftKey)
        return
      }
      // Start typing on a selected topic to replace its text
      if (primary && key.length === 1 && !e.altKey) {
        e.preventDefault()
        st.startEdit(primary)
        st.setDraft(key)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [rf])
}
