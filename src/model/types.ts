export type StructureId = 'mindmap' | 'logic-right' | 'logic-left' | 'brace' | 'tree' | 'tree-right' | 'timeline' | 'fishbone' | 'tree-table' | 'matrix' | 'grid'
export type BranchLayout = 'logic-right' | 'logic-left' | 'tree'
export type ShapeId = 'rounded' | 'rect' | 'pill' | 'underline' | 'diamond'
export type ConnectorId = 'curve' | 'elbow' | 'straight' | 'brace'
/** How topics are drawn across the map: the theme's own look, or one of the alternative styles. */
export type LookId = 'theme' | 'outline' | 'underline' | 'pill' | 'soft' | 'plain' | 'square'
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
  /** Free positioning: how far this topic (and its branch) was dragged from its automatic spot. */
  offset?: { x: number; y: number }
  /** Short tags shown as chips under the topic. */
  labels?: string[]
  /** Task info: dates as yyyy-mm-dd, duration in days, progress 0–100. */
  task?: TaskInfo
}

export interface TaskInfo {
  start?: string
  end?: string
  days?: number
  progress?: number
}

/** A dashed outline grouping a run of sibling topics (with their branches), or a whole tree when parentId is null. */
export interface Boundary {
  id: string
  parentId: string | null
  fromId: string
  toId: string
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
  /** one: reveal subtopics one at a time and drill into each right away; breadth: reveal them all, then drill in; all: show them together. */
  delivery: 'all' | 'one' | 'breadth'
  align: 'left' | 'center' | 'right'
  /** Look of the slides: black like a keynote, warm paper, or the branch's own colour. */
  theme?: 'noir' | 'paper' | 'colour'
  /** How a heading and its topics are laid out on a slide. Auto = brace for the overview, list for the rest. */
  layout?: 'auto' | 'brace' | 'list' | 'indent' | 'branch' | 'spine'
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
  /** Topic style across the map (the style variants in the layout gallery). */
  look?: LookId
  /** Topics can be dragged anywhere; off = the tidy automatic layout. */
  freeLayout?: boolean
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
  boundaries?: Boundary[]
  settings: MapSettings
}

export interface MapFile {
  app: 'noda'
  version: 1
  title: string
  sheets: Sheet[]
  activeSheetId: string
}
