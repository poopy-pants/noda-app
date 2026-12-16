/**
 * Thin wrapper over Tauri's dialog + fs plugins with a browser fallback,
 * so the same UI works in `npm run tauri dev` and in a plain browser.
 * Nothing here ever touches the network.
 */

export const isTauri = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

export interface OpenedFile {
  name: string
  path: string | null
  text: string
}

export interface SaveOptions {
  defaultName: string
  ext: string
  filterName: string
  /** When set (desktop only) the file is written there without asking. */
  path?: string | null
}

const baseName = (p: string) => p.split(/[\\/]/).pop() ?? p

export async function openTextFile(exts: string[], filterName: string): Promise<OpenedFile | null> {
  if (isTauri()) {
    const { open } = await import('@tauri-apps/plugin-dialog')
    const { readTextFile } = await import('@tauri-apps/plugin-fs')
    const picked = await open({ multiple: false, directory: false, filters: [{ name: filterName, extensions: exts }] })
    if (!picked || Array.isArray(picked)) return null
    const text = await readTextFile(picked)
    return { name: baseName(picked), path: picked, text }
  }
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = exts.map((e) => `.${e}`).join(',')
    input.style.display = 'none'
    input.addEventListener('change', async () => {
      const file = input.files?.[0]
      input.remove()
      if (!file) return resolve(null)
      resolve({ name: file.name, path: null, text: await file.text() })
    })
    input.addEventListener('cancel', () => {
      input.remove()
      resolve(null)
    })
    document.body.appendChild(input)
    input.click()
  })
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}

const withExt = (name: string, ext: string) => (name.toLowerCase().endsWith(`.${ext}`) ? name : `${name}.${ext}`)

async function pickSavePath(opts: SaveOptions): Promise<string | null> {
  const { save } = await import('@tauri-apps/plugin-dialog')
  const p = await save({ defaultPath: withExt(opts.defaultName, opts.ext), filters: [{ name: opts.filterName, extensions: [opts.ext] }] })
  return p ? withExt(p, opts.ext) : null
}

/** Returns the saved path (desktop), 'download' (browser) or null if cancelled. */
export async function saveTextFile(text: string, opts: SaveOptions): Promise<string | null> {
  if (isTauri()) {
    const path = opts.path ?? (await pickSavePath(opts))
    if (!path) return null
    const { writeTextFile } = await import('@tauri-apps/plugin-fs')
    await writeTextFile(path, text)
    return path
  }
  const mime = opts.ext === 'json' || opts.ext === 'noda' ? 'application/json' : opts.ext === 'svg' ? 'image/svg+xml' : 'text/markdown'
  downloadBlob(new Blob([text], { type: `${mime};charset=utf-8` }), withExt(opts.defaultName, opts.ext))
  return 'download'
}

export async function saveBinaryFile(bytes: Uint8Array, opts: SaveOptions): Promise<string | null> {
  if (isTauri()) {
    const path = opts.path ?? (await pickSavePath(opts))
    if (!path) return null
    const { writeFile } = await import('@tauri-apps/plugin-fs')
    await writeFile(path, bytes)
    return path
  }
  downloadBlob(new Blob([bytes as BlobPart], { type: 'image/png' }), withExt(opts.defaultName, opts.ext))
  return 'download'
}

export { baseName }
