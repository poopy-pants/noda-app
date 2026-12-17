import { isTauri } from './fileService'

/** Which display Pitch should present on (null = the one Noda is on). Picked in the Pitch tab. */
let pitchScreen: string | null = null
export const setPitchScreen = (name: string | null) => {
  pitchScreen = name
}
export const getPitchScreen = () => pitchScreen

/** The displays connected right now (desktop app only). */
export async function listScreens(): Promise<{ name: string; current: boolean }[]> {
  if (!isTauri()) return []
  try {
    const { availableMonitors, currentMonitor } = await import('@tauri-apps/api/window')
    const [all, cur] = await Promise.all([availableMonitors(), currentMonitor()])
    return all.map((m, i) => ({ name: m.name ?? `Screen ${i + 1}`, current: !!cur && m.name === cur.name && m.position.x === cur.position.x && m.position.y === cur.position.y }))
  } catch {
    return []
  }
}

/** Pitch and Zen fill the screen while they run, and put the window back the way it was afterwards. */
let madeFullscreen = false
export async function appFullscreen(on: boolean) {
  if (isTauri()) {
    const { getCurrentWindow } = await import('@tauri-apps/api/window')
    const w = getCurrentWindow()
    if (on) {
      if (await w.isFullscreen().catch(() => true)) return
      await w.setFullscreen(true).catch(() => {})
      madeFullscreen = true
    } else if (madeFullscreen) {
      madeFullscreen = false
      await w.setFullscreen(false).catch(() => {})
    }
  } else if (on) {
    if (document.fullscreenElement || !document.documentElement.requestFullscreen) return
    await document.documentElement.requestFullscreen().catch(() => {})
    madeFullscreen = !!document.fullscreenElement
  } else if (madeFullscreen) {
    madeFullscreen = false
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {})
  }
}
