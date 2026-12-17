import type { NodeItem } from './types'

type Nodes = Record<string, NodeItem>

/** A checklist item is done when ticked, or — if it is itself a checklist with items — when all of those are done. */
export function isDone(nodes: Nodes, id: string, seen = new Set<string>()): boolean {
  const n = nodes[id]
  if (!n || seen.has(id)) return false
  seen.add(id)
  if (n.checklist && n.children.length) return n.children.every((c) => isDone(nodes, c, seen))
  return !!n.done
}

/** Progress of a checklist topic over its direct subtopics. Only a checklist with subtopics has one. */
export function progressOf(nodes: Nodes, id: string): { done: number; total: number } | null {
  const n = nodes[id]
  if (!n?.checklist || !n.children.length) return null
  const total = n.children.length
  const done = n.children.filter((c) => isDone(nodes, c)).length
  return { done, total }
}

/** Is this topic a tick-able item? Either its parent is a checklist, or it's a checklist with
 *  nothing under it yet, which is just a single tick box of its own. */
export function isCheckItem(nodes: Nodes, id: string): boolean {
  const n = nodes[id]
  if (!n) return false
  if (n.checklist && !n.children.length) return true
  const p = n.parentId
  return !!(p && nodes[p]?.checklist)
}
