import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { PRESETS, PRESET_GROUPS, type Preset } from '../model/presets'
import type { MapSettings } from '../model/types'
import { LayoutPreview } from './LayoutPreview'

/** Layout families, each with its style variants, drawn as real mini maps in the current theme. */
export function LayoutGallery({
  base,
  selectedId,
  onPick,
  tileH = 66,
  autoFocusFirst,
}: {
  base: Pick<MapSettings, 'themeId' | 'paletteId' | 'font' | 'rainbow' | 'background'>
  selectedId?: string
  onPick: (p: Preset) => void
  tileH?: number
  autoFocusFirst?: boolean
}) {
  const [closed, setClosed] = useState<Record<string, boolean>>({})
  return (
    <div data-testid="layout-gallery">
      {PRESET_GROUPS.map((g, gi) => (
        <div key={g} className="mb-4 last:mb-0">
          <button
            className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-ui-text"
            onClick={() => setClosed((c) => ({ ...c, [g]: !c[g] }))}
          >
            <ChevronDown size={13} className={`transition-transform ${closed[g] ? '-rotate-90' : ''}`} />
            {g}
          </button>
          {!closed[g] && (
            <div className="grid grid-cols-3 gap-2.5">
              {PRESETS.filter((p) => p.group === g).map((p, i) => (
                <button
                  key={p.id}
                  title={`${g} · ${p.name}`}
                  data-preset={p.id}
                  autoFocus={autoFocusFirst && gi === 0 && i === 0}
                  onClick={() => onPick(p)}
                  className={`overflow-hidden rounded-lg p-1.5 outline-none transition focus-visible:ring-2 focus-visible:ring-accent/60 ${
                    selectedId === p.id ? 'ring-2 ring-accent' : 'ring-1 ring-ui-border hover:ring-accent/60'
                  }`}
                  style={{ height: tileH, background: base.background ?? undefined }}
                >
                  <LayoutPreview structure={p.structure} connector={p.connector} look={p.look} base={base} />
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
