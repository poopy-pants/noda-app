import type { ConnectorId, LookId, MapSettings, StructureId } from './types'

/** One tile in the layout gallery: a structure plus the line and topic style that go with it. */
export interface Preset {
  id: string
  group: string
  name: string
  structure: StructureId
  connector: ConnectorId
  look: LookId
}

const p = (group: string, id: string, name: string, structure: StructureId, connector: ConnectorId, look: LookId): Preset => ({
  id,
  group,
  name,
  structure,
  connector,
  look,
})

export const PRESETS: Preset[] = [
  p('Mind Map', 'mind-classic', 'Classic', 'mindmap', 'curve', 'theme'),
  p('Mind Map', 'mind-outline', 'Outline', 'mindmap', 'curve', 'outline'),
  p('Mind Map', 'mind-underline', 'Underline', 'mindmap', 'curve', 'underline'),
  p('Mind Map', 'mind-pill', 'Bubbles', 'mindmap', 'curve', 'pill'),
  p('Mind Map', 'mind-elbow', 'Square lines', 'mindmap', 'elbow', 'square'),
  p('Mind Map', 'mind-soft', 'Soft', 'mindmap', 'straight', 'soft'),

  p('Logic Chart', 'logic-classic', 'Classic', 'logic-right', 'elbow', 'theme'),
  p('Logic Chart', 'logic-underline', 'Underline', 'logic-right', 'curve', 'underline'),
  p('Logic Chart', 'logic-plain', 'Plain', 'logic-right', 'elbow', 'plain'),
  p('Logic Chart', 'logic-outline', 'Outline', 'logic-right', 'curve', 'outline'),
  p('Logic Chart', 'logic-pill', 'Bubbles', 'logic-right', 'curve', 'pill'),
  p('Logic Chart', 'logic-left', 'To the left', 'logic-left', 'elbow', 'theme'),

  p('Brace Map', 'brace-classic', 'Classic', 'brace', 'brace', 'theme'),
  p('Brace Map', 'brace-plain', 'Plain', 'brace', 'brace', 'plain'),
  p('Brace Map', 'brace-outline', 'Outline', 'brace', 'brace', 'outline'),
  p('Brace Map', 'brace-pill', 'Bubbles', 'brace', 'brace', 'pill'),
  p('Brace Map', 'brace-underline', 'Underline', 'brace', 'brace', 'underline'),
  p('Brace Map', 'brace-soft', 'Soft', 'brace', 'brace', 'soft'),

  p('Org Chart', 'org-classic', 'Classic', 'tree', 'elbow', 'theme'),
  p('Org Chart', 'org-outline', 'Outline', 'tree', 'elbow', 'outline'),
  p('Org Chart', 'org-straight', 'Straight lines', 'tree', 'straight', 'square'),
  p('Org Chart', 'org-plain', 'Plain', 'tree', 'elbow', 'plain'),
  p('Org Chart', 'org-curve', 'Curved', 'tree', 'curve', 'pill'),
  p('Org Chart', 'org-soft', 'Soft', 'tree', 'elbow', 'soft'),

  p('Tree Chart', 'tree-classic', 'Classic', 'tree-right', 'elbow', 'theme'),
  p('Tree Chart', 'tree-plain', 'Plain', 'tree-right', 'elbow', 'plain'),
  p('Tree Chart', 'tree-outline', 'Outline', 'tree-right', 'elbow', 'outline'),
  p('Tree Chart', 'tree-curve', 'Curved', 'tree-right', 'curve', 'underline'),
  p('Tree Chart', 'tree-square', 'Square', 'tree-right', 'straight', 'square'),
  p('Tree Chart', 'tree-soft', 'Soft', 'tree-right', 'elbow', 'soft'),

  p('Timeline', 'time-classic', 'Classic', 'timeline', 'elbow', 'theme'),
  p('Timeline', 'time-pill', 'Bubbles', 'timeline', 'elbow', 'pill'),
  p('Timeline', 'time-outline', 'Outline', 'timeline', 'elbow', 'outline'),
  p('Timeline', 'time-underline', 'Underline', 'timeline', 'curve', 'underline'),
  p('Timeline', 'time-square', 'Square', 'timeline', 'straight', 'square'),
  p('Timeline', 'time-soft', 'Soft', 'timeline', 'elbow', 'soft'),

  p('Fishbone', 'fish-classic', 'Classic', 'fishbone', 'elbow', 'theme'),
  p('Fishbone', 'fish-underline', 'Underline', 'fishbone', 'elbow', 'underline'),
  p('Fishbone', 'fish-outline', 'Outline', 'fishbone', 'elbow', 'outline'),

  p('Tree Table', 'table-classic', 'Classic', 'tree-table', 'elbow', 'theme'),
  p('Tree Table', 'table-soft', 'Soft', 'tree-table', 'elbow', 'soft'),
  p('Tree Table', 'table-plain', 'Plain', 'tree-table', 'elbow', 'outline'),

  p('Matrix', 'matrix-classic', 'Classic', 'matrix', 'curve', 'theme'),
  p('Matrix', 'matrix-soft', 'Soft', 'matrix', 'elbow', 'soft'),
  p('Matrix', 'matrix-plain', 'Plain', 'matrix', 'curve', 'underline'),

  p('Grid', 'grid-classic', 'Classic', 'grid', 'elbow', 'theme'),
  p('Grid', 'grid-soft', 'Soft', 'grid', 'elbow', 'soft'),
  p('Grid', 'grid-plain', 'Plain', 'grid', 'elbow', 'plain'),
  p('Grid', 'grid-brace', 'Braces', 'grid', 'brace', 'outline'),
]

export const PRESET_GROUPS = [...new Set(PRESETS.map((x) => x.group))]

export const presetById = (id: string) => PRESETS.find((x) => x.id === id)

/** The tile that matches a map's current settings, if any. */
export const currentPreset = (s: MapSettings) =>
  PRESETS.find((x) => x.structure === s.structure && x.connector === s.connector && x.look === (s.look ?? 'theme'))
