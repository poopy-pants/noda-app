export type StructureId = 'mindmap' | 'logic-right' | 'logic-left' | 'tree' | 'timeline' | 'fishbone'
export type BranchLayout = 'logic-right' | 'logic-left' | 'tree'
export type ShapeId = 'rounded' | 'rect' | 'pill' | 'underline' | 'diamond'
export type ConnectorId = 'curve' | 'elbow' | 'straight'
export type FontId = 'system' | 'serif' | 'rounded' | 'mono'
export type LineWidthId = 'thin' | 'default' | 'thick'
export type Appearance = 'light' | 'dark'

export interface NodeStyle {
  shape?: ShapeId
  fill?: string
  border?: string
  textColor?: string
  fontSize?: number
  bold?: boolean
  italic?: boolean
  strike?: boolean
  underline?: boolean
  align?: 'left' | 'center' | 'right'
  branchColor?: string
  connector?: ConnectorId
  lineWidth?: LineWidthId
  /** Fixed topic width in px; text wraps inside it. Unset = fit to text. */
  width?: number
}

export interface NodeItem {
  id: string
  text: string
  parentId: string | null
  children: string[]
  collapsed?: boolean
  style?: NodeStyle
  /** Sub-branch layout override: applies to this node's children. */
  layout?: BranchLayout
  markers?: string[]
  sticker?: string
  /** This topic is a checklist: its subtopics get tick boxes and it shows a progress ring. */
  checklist?: boolean
  /** Ticked off (only meaningful when the parent is a checklist). */
  done?: boolean
}

export interface Relationship {
  id: string
  from: string
  to: string
  label?: string
  /** Hand-shaped curve: control points as offsets from the source (c1) and target (c2) topic centres,
   *  so the curve keeps its shape when the topics move. Absent = automatic curve. */
  c1?: { x: number; y: number }
  c2?: { x: number; y: number }
}

export interface Summary {
  id: string
  parentId: string
  fromId: string
  toId: string
  text: string
}

export interface PitchSettings {
  aspect: 'auto' | '16:9' | '4:3'
  topicSlides: 'auto' | 'main' | 'all'
  delivery: 'all' | 'one'
  align: 'left' | 'center' | 'right'
  /** Look of the slides: black like a keynote, warm paper, or the branch's own colour. */
  theme?: 'noir' | 'paper' | 'colour'
}

export interface MapSettings {
  structure: StructureId
  themeId: string
  paletteId: string
  background?: string
  rainbow: boolean
  connector: ConnectorId
  dotGrid: boolean
  font: FontId
  lineWidth: LineWidthId
  balanced: boolean
  compact: boolean
  relFollowTopic: boolean
  pitch: PitchSettings
}

export interface Sheet {
  id: string
  title: string
  rootId: string
  /** Extra central topics, each the root of its own tree, placed at (x, y) = its centre. */
  floating?: { id: string; x: number; y: number }[]
  nodes: Record<string, NodeItem>
  relationships: Relationship[]
  summaries: Summary[]
  settings: MapSettings
}

export interface MapFile {
  app: 'noda'
  version: 1
  title: string
  sheets: Sheet[]
  activeSheetId: string
}
