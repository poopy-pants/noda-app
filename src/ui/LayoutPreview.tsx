import { memo, useMemo } from 'react'
import { computeLayout } from '../layout/engine'
import { layoutToSvg } from '../services/exporters'
import { defaultSettings, sheetFromOutline } from '../model/defaults'
import type { ConnectorId, LookId, MapSettings, StructureId } from '../model/types'

const OUTLINE: Parameters<typeof sheetFromOutline>[1] = [
  'Topic',
  [
    ['Main', [['Sub'], ['Sub']]],
    ['Main', [['Sub'], ['Sub']]],
    ['Main', [['Sub'], ['Sub']]],
  ],
]

const cache = new Map<string, string>()

/** A real, tiny render of a sample map in a given layout and style, so the gallery shows exactly what you get. */
export const LayoutPreview = memo(function LayoutPreview({
  structure,
  connector,
  look,
  base,
  className,
}: {
  structure: StructureId
  connector: ConnectorId
  look: LookId
  base: Pick<MapSettings, 'themeId' | 'paletteId' | 'font' | 'rainbow' | 'background'>
  className?: string
}) {
  const key = [structure, connector, look, base.themeId, base.paletteId, base.font, base.rainbow, base.background ?? ''].join('|')
  const url = useMemo(() => {
    const hit = cache.get(key)
    if (hit) return hit
    const settings: MapSettings = { ...defaultSettings(structure, base.themeId), ...base, structure, connector, look, freeLayout: false }
    const sheet = sheetFromOutline('preview', OUTLINE, settings)
    const { svg } = layoutToSvg(computeLayout(sheet), 18)
    const u = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
    cache.set(key, u)
    return u
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return <img src={url} alt="" draggable={false} className={`h-full w-full object-contain ${className ?? ''}`} />
})
