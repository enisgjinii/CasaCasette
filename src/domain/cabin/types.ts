import type { ContextInstance } from '@/domain/context/context'
import type { FootprintSpec } from '@/domain/footprint/footprint'
/**
 * Core domain model of a parametric cabin.
 * Units: lengths in metres (…M), wall thickness in millimetres (…Mm), angles in degrees (…Deg).
 *
 * Plan coordinate system (also used by the 3D viewer, Y is up):
 *   x → cabin width (left → right), z → cabin depth (back → front), origin at plan centre, floor at y = 0.
 *   The "front" wall is the one at +z, facing the default camera.
 */

export const WALL_IDS = ['front', 'back', 'left', 'right'] as const
/** `corner` is the angled front-right face of a five-sided corner cabin; it exists only with that footprint. */
export type WallId = (typeof WALL_IDS)[number] | 'corner'
export const OPENING_WALL_IDS = [...WALL_IDS, 'corner'] as const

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

export const WOOD_TONES = ['natural', 'whitewash', 'honey', 'walnut', 'grey', 'red'] as const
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
  /** 'logs' stacks horizontal blockhouse courses instead of slim balusters. */
  style?: 'logs'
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
  frontOverhangM?: number
  boardThicknessM?: number
  covering: RoofCovering
  /** Mono-pitch only: the wall carrying the high edge of the roof. */
  highSide: (typeof WALL_IDS)[number]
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
  interiorWallTone?: WoodTone
  interiorWallTones?: Partial<Record<WallId, WoodTone | 'match'>>
  /** Colour of window / door frames (library models and built-in meshes). */
  frame: FrameFinish
  glassTint: GlassTint
}

export interface Accessories {
  woodTreatment: boolean
  gutters: boolean
  installation: boolean
}

export interface InteriorWall {
  door?: { id: string; positionM: number; widthM: number; heightM: number }
  id: string
  /** Axis of a full-span orthogonal partition. Position measured from plan centre. */
  axis: 'x' | 'z'
  positionM: number
  thicknessM: number
}

export interface Room {
  id: string
  name: string
  material: 'wood' | 'tile' | 'concrete'
  x0: number
  x1: number
  z0: number
  z1: number
}

/** A freely drawn, axis-aligned interior wall. Coordinates are metres from the floor centre. */
/** A door (doorway) or window cut into a drawn wall. Offset is the centre along the wall from its left/top end. */
export interface WallOpening {
  id: string
  kind: 'door' | 'window'
  offsetM: number
  widthM: number
  heightM: number
  /** Height of the bottom edge above the floor; always 0 for doors. */
  sillM: number
}

export interface DrawnWall {
  openings?: WallOpening[]
  id: string
  x0: number
  z0: number
  x1: number
  z1: number
  thicknessM: number
}

export interface FurnitureItem {
  id: string
  /** Key of the furniture catalog (domain/furniture/catalog.ts). */
  kind: string
  /** Centre of the footprint, plan metres from the floor centre. */
  xM: number
  zM: number
  rotation: number
}

export interface Staircase {
  id: string
  fromFloorId: string
  toFloorId: string
  type: 'straight' | 'l' | 'u'
  xM: number
  zM: number
  rotation: 0 | 90 | 180 | 270
  widthM: number
  treadM: number
  steps: number
  landingM: number
  railing: boolean
  material: 'wood' | 'steel'
}

/** A level owns architectural data; the roof and project identity belong to the building. */
export interface BuildingFloor {
  /** Non-rectangular footprint inside the width × depth bounding box; absent for a rectangle. */
  footprint?: FootprintSpec
  walls?: DrawnWall[]
  furniture?: FurnitureItem[]
  partitions?: InteriorWall[]
  rooms?: Room[]
  id: string
  name: string
  visible: boolean
  slabThicknessM: number
  dimensions: Dimensions
  wallThicknessMm: WallThicknessMm
  cornerJoint: CornerJoint
  openings: Opening[]
  finishes: Finishes
  extension?: ExtensionConfig
}

export interface BuildingLevels {
  stairs?: Staircase[]
  activeFloorId: string
  floors: BuildingFloor[]
}

export const CABIN_SCHEMA_VERSION = 3

export interface CabinConfiguration {
  /** Optional only for in-memory legacy constructors. Parsed/saved designs are normalized. */
  building?: BuildingLevels
  footprint?: FootprintSpec
  walls?: DrawnWall[]
  furniture?: FurnitureItem[]
  partitions?: InteriorWall[]
  rooms?: Room[]
  /** Internal derived adapter: intermediate walls end at a flat ceiling. Never persisted. */
  flatCeiling?: boolean
  schemaVersion: typeof CABIN_SCHEMA_VERSION
  id: string
  name: string
  dimensions: Dimensions
  wallThicknessMm: WallThicknessMm
  cornerJoint: CornerJoint
  /** Catalogue product this design started from; drives illustrative objects in the 3D view. */
  productId?: string
  /** Freestanding timber shelter with no walls or deck. */
  carport?: { postSizeM: number }
  caravanBay?: { widthM: number }
  /** Width of an open left-side porch carried by the main roof. */
  leftPorchM?: number
  bareFloor?: boolean
  contextObjects?: ContextInstance[]
  /** The front side has no wall, only narrow corner returns (woodsheds). */
  openFront?: boolean
  roof: RoofConfig
  openings: Opening[]
  finishes: Finishes
  accessories: Accessories
  /** Optional exterior extension attached to one cabin wall. */
  extension?: ExtensionConfig
}
