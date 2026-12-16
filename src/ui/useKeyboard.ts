import { useEffect } from 'react'
import { useReactFlow } from '@xyflow/react'
import { useStore, activeSheet, undo, redo } from '../store/store'
import { neighbor } from '../layout/current'
import { exportMap, newMap, openMap, saveMap } from '../services/fileActions'

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)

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
      if (mod && lower === 'o') {
        e.preventDefault()
        openMap()
        return
      }
      if (isTyping(e.target)) return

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
        else if (lower === 'v') st.paste()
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
        } else if (key === 'Enter' && e.shiftKey) {
          e.preventDefault()
          st.addCentralTopic()
        } else if (lower === 'n' && e.shiftKey) {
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
      if (key === ' ') return // Space is the hand tool (hold and drag to pan)

      if (key === 'Tab') {
        e.preventDefault()
        st.addChild(primary ?? sheet.rootId)
        return
      }
      if (key === 'Enter') {
        e.preventDefault()
        if (st.extraSel?.kind === 'summary') return st.startEdit(st.extraSel.id, 'summary')
        if (st.extraSel?.kind === 'rel') return st.startEdit(st.extraSel.id, 'rel')
        if (!primary) st.select([sheet.rootId])
        // Enter edits the topic (Enter again finishes); Shift+Enter adds a topic after it
        else if (e.shiftKey) st.addSibling(primary, e.altKey)
        else st.startEdit(primary)
        return
      }
      if (key === 'F2') {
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
