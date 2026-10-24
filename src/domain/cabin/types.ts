/**
 * Core domain model of a parametric cabin.
 * Units: lengths in metres (…M), wall thickness in millimetres (…Mm), angles in degrees (…Deg).
 *
 * Plan coordinate system (also used by the 3D viewer, Y is up):
 *   x → cabin width (left → right), z → cabin depth (back → front), origin at plan centre, floor at y = 0.
 *   The "front" wall is the one at +z, facing the default camera.
 */

export const WALL_IDS = ['front', 'back', 'left', 'right'] as const
export type WallId = (typeof WALL_IDS)[number]

export const WALL_THICKNESSES_MM = [28, 35, 45, 58] as const
export type WallThicknessMm = (typeof WALL_THICKNESSES_MM)[number]

export const ROOF_TYPES = ['gable', 'mono'] as const
export type RoofType = (typeof ROOF_TYPES)[number]

export const ROOF_COVERINGS = ['timber', 'shingles-red', 'shingles-green', 'steel-moro'] as const
export type RoofCovering = (typeof ROOF_COVERINGS)[number]

export const OPENING_KINDS = ['door', 'window'] as const
export type OpeningKind = (typeof OPENING_KINDS)[number]

/** Stable id of an entry in the opening catalogue (src/data/openingCatalog.ts): built-in presets and library models. */
export type OpeningVariant = string

export const FLOOR_THICKNESSES_MM = [19, 28] as const
export type FloorThicknessMm = (typeof FLOOR_THICKNESSES_MM)[number]

export const GLAZINGS = ['single', 'double', 'premium'] as const
export type Glazing = (typeof GLAZINGS)[number]

export const WOOD_TONES = ['natural', 'honey', 'walnut', 'grey'] as const
export type WoodTone = (typeof WOOD_TONES)[number]

export const FRAME_FINISHES = ['natural', 'honey', 'walnut', 'white', 'anthracite'] as const
export type FrameFinish = (typeof FRAME_FINISHES)[number]

export const GLASS_TINTS = ['clear', 'tinted'] as const
export type GlassTint = (typeof GLASS_TINTS)[number]

/** Flush: walls end at the corner line. Protruding: alternating log ends project past the corner (see geometry/corners.ts). */
export const CORNER_JOINTS = ['flush', 'protruding'] as const
export type CornerJoint = (typeof CORNER_JOINTS)[number]

export const EXTENSION_TYPES = ['terrace', 'veranda', 'covered-porch', 'deck'] as const
export type ExtensionType = (typeof EXTENSION_TYPES)[number]

export const EXTENSION_ROOF_STYLES = ['none', 'flat', 'lean-to', 'gable'] as const
export type ExtensionRoofStyle = (typeof EXTENSION_ROOF_STYLES)[number]

export interface ExtensionRailing {
  enabled: boolean
  heightM: number
  entryGapM: number
}

export interface ExtensionConfig {
  id: string
  type: ExtensionType
  wall: WallId
  offsetM: number
  widthM: number
  depthM: number
  deckElevationM: number
  deckThicknessM: number
  covered: boolean
  roofStyle: ExtensionRoofStyle
  roofPitchDeg: number
  roofCovering: RoofCovering
  roofIndependent: boolean
  postCount: number
  railing: ExtensionRailing
  finishId?: string
}


export interface Dimensions {
  /** External width (x axis), m. */
  widthM: number
  /** External depth (z axis), m. */
  depthM: number
  /** Eave / low wall height above floor, m. */
  wallHeightM: number
}

export interface RoofConfig {
  type: RoofType
  pitchDeg: number
  overhangM: number
  covering: RoofCovering
  /** Mono-pitch only: the wall carrying the high edge of the roof. */
  highSide: WallId
}

export interface Opening {
  id: string
  kind: OpeningKind
  variant: OpeningVariant
  wall: WallId
  widthM: number
  heightM: number
  /** Distance from the wall's left outer corner (seen from outside) to the opening's left edge, m. */
  offsetM: number
  /** Height of the lower edge above the floor, m. Doors are always at floor level. */
  sillHeightM: number
}

export interface Finishes {
  glazing: Glazing
  floorThicknessMm: FloorThicknessMm
  woodTone: WoodTone
  /** Colour of window / door frames (library models and built-in meshes). */
  frame: FrameFinish
  glassTint: GlassTint
}

export interface Accessories {
  woodTreatment: boolean
  gutters: boolean
  installation: boolean
}

export const CABIN_SCHEMA_VERSION = 2

export interface CabinConfiguration {
  schemaVersion: typeof CABIN_SCHEMA_VERSION
  id: string
  name: string
  dimensions: Dimensions
  wallThicknessMm: WallThicknessMm
  cornerJoint: CornerJoint
  roof: RoofConfig
  openings: Opening[]
  finishes: Finishes
  accessories: Accessories
  /** Optional exterior extension attached to one cabin wall. */
  extension?: ExtensionConfig
}
