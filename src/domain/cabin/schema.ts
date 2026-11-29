import contextAssets from '@/data/contextAssets.json'
import { z } from 'zod'
import { footprintErrors } from '@/domain/footprint/footprint'
import { wallErrors } from '@/domain/building/drawnWalls'
import { FURNITURE_KINDS } from '@/domain/furniture/catalog'
import { projectFloor } from '@/domain/building/levels'
import { MAX_NAME_LENGTH, OPENING_RULES } from '@/data/limits'
import { isKnownVariant } from '@/data/openingCatalog'
import {
  CABIN_SCHEMA_VERSION,
  EXTENSION_ROOF_STYLES,
  EXTENSION_TYPES,
  FLOOR_THICKNESSES_MM,
  FRAME_FINISHES,
  CORNER_JOINTS,
  GLASS_TINTS,
  GLAZINGS,
  OPENING_KINDS,
  ROOF_COVERINGS,
  ROOF_TYPES,
  WALL_IDS,
  OPENING_WALL_IDS,
  WALL_THICKNESSES_MM,
  WOOD_TONES,
  type CabinConfiguration,
} from './types'

const literalUnion = <T extends readonly number[]>(values: T) =>
  z.number().refine((v): v is T[number] => values.includes(v), { message: 'Valore non ammesso' })

// Schema bounds are deliberately generous: out-of-range values are *flagged* by validation,
// while the schema only guarantees finite, bounded numbers that can never break the viewer.
const finite = (min: number, max: number) => z.number().finite().min(min).max(max)

const openingSchema = z.object({
  id: z.string().min(1).max(64),
  kind: z.enum(OPENING_KINDS),
  variant: z.string().max(64).refine(isKnownVariant, { message: 'Elemento sconosciuto' }),
  wall: z.enum(OPENING_WALL_IDS),
  widthM: finite(0.1, 20),
  heightM: finite(0.1, 10),
  offsetM: finite(-20, 40),
  sillHeightM: finite(0, 10),
})


const extensionSchema = z.object({
  id: z.string().min(1).max(64),
  type: z.enum(EXTENSION_TYPES),
  wall: z.enum(WALL_IDS),
  offsetM: finite(-20, 40),
  widthM: finite(0.5, 20),
  depthM: finite(0.3, 10),
  deckElevationM: finite(0, 2),
  deckThicknessM: finite(0.02, 0.3),
  covered: z.boolean(),
  roofStyle: z.enum(EXTENSION_ROOF_STYLES),
  roofPitchDeg: finite(0, 60),
  roofCovering: z.enum(ROOF_COVERINGS),
  roofIndependent: z.boolean(),
  postCount: z.number().int().min(2).max(12),
  railing: z.object({
    enabled: z.boolean(),
    heightM: finite(0.6, 1.3),
    entryGapM: finite(0, 6),
    style: z.literal('logs').optional(),
  }),
  finishId: z.string().max(64).optional(),
})

const partitionSchema = z.object({
  door: z.object({ id: z.string().min(1).max(64), positionM: finite(-15, 15), widthM: finite(0.6, 1.2), heightM: finite(1.8, 2.4) }).optional(),
  id: z.string().min(1).max(64), axis: z.enum(['x', 'z']), positionM: finite(-15, 15), thicknessM: finite(0.04, 0.3),
})
const roomSchema = z.object({
  id: z.string().min(1).max(300), name: z.string().max(80), material: z.enum(['wood', 'tile', 'concrete']),
  x0: finite(-15, 15), x1: finite(-15, 15), z0: finite(-15, 15), z1: finite(-15, 15),
}).refine((r) => r.x1 > r.x0 && r.z1 > r.z0, 'Confini stanza non validi')
const wallOpeningSchema = z.object({
  id: z.string().min(1).max(64), kind: z.enum(['door', 'window']),
  offsetM: finite(0, 30), widthM: finite(0.5, 2.4), heightM: finite(0.4, 3), sillM: finite(0, 3),
})
const footprintSchema = z.object({
  shape: z.enum(['l', 't', 'u', 'corner']),
  at: z.enum(['ne', 'nw', 'se', 'sw', 'n', 'e', 's', 'w']),
  notchXM: finite(0.8, 30), notchZM: finite(0.8, 30),
})
const drawnWallSchema = z.object({
  openings: z.array(wallOpeningSchema).max(6).optional(),
  id: z.string().min(1).max(64), x0: finite(-15, 15), z0: finite(-15, 15), x1: finite(-15, 15), z1: finite(-15, 15), thicknessM: finite(0.04, 0.3),
})
const furnitureSchema = z.object({
  id: z.string().min(1).max(64), kind: z.enum(FURNITURE_KINDS),
  xM: finite(-15, 15), zM: finite(-15, 15),
  rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]),
})
const stairSchema = z.object({
  id: z.string().min(1).max(64), fromFloorId: z.string().min(1).max(80), toFloorId: z.string().min(1).max(80),
  type: z.enum(['straight', 'l', 'u']), xM: finite(-15, 15), zM: finite(-15, 15), rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]),
  widthM: finite(0.6, 1.5), treadM: finite(0.2, 0.4), steps: z.number().int().min(8).max(30), landingM: finite(0.6, 2),
  railing: z.boolean(), material: z.enum(['wood', 'steel']),
})

const cabinConfigBaseSchema = z.object({
  schemaVersion: z.literal(CABIN_SCHEMA_VERSION),
  id: z.string().min(1).max(64),
  name: z.string().max(MAX_NAME_LENGTH),
  dimensions: z.object({
    widthM: finite(0.5, 30),
    depthM: finite(0.5, 30),
    wallHeightM: finite(0.5, 10),
  }),
  wallThicknessMm: literalUnion(WALL_THICKNESSES_MM),
  cornerJoint: z.enum(CORNER_JOINTS).default('flush'),
  openFront: z.boolean().optional(),
  productId: z.string().max(80).optional(),
  carport: z.object({ postSizeM: finite(0.06, 0.3) }).optional(),
  caravanBay: z.object({ widthM: finite(1, 5) }).optional(),
  bareFloor: z.boolean().optional(),
  contextObjects: z.array(z.object({
    id: z.string().min(1).max(80),
    asset: z.enum(Object.keys(contextAssets) as [keyof typeof contextAssets, ...(keyof typeof contextAssets)[]]),
    x: finite(-15, 15), z: finite(-15, 15),
    facing: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]),
    surface: z.enum(['ground', 'floor']), hidden: z.boolean().optional(),
  })).max(32).refine((items) => new Set(items.map((item) => item.id)).size === items.length).optional(),
  roof: z.object({
    type: z.enum(ROOF_TYPES),
    pitchDeg: finite(1, 60),
    overhangM: finite(0, 3),
    frontOverhangM: finite(0, 2).optional(),
    boardThicknessM: finite(0.01, 0.1).optional(),
    covering: z.enum(ROOF_COVERINGS),
    highSide: z.enum(WALL_IDS),
  }),
  openings: z.array(openingSchema).max(OPENING_RULES.maxOpenings),
  finishes: z.object({
    glazing: z.enum(GLAZINGS),
    floorThicknessMm: literalUnion(FLOOR_THICKNESSES_MM),
    woodTone: z.enum(WOOD_TONES),
    interiorWallTone: z.enum(WOOD_TONES).optional(),
    interiorWallTones: z.partialRecord(z.enum(WALL_IDS), z.enum([...WOOD_TONES, 'match'])).optional(),
    frame: z.enum(FRAME_FINISHES).default('natural'),
    glassTint: z.enum(GLASS_TINTS).default('clear'),
  }),
  accessories: z.object({
    woodTreatment: z.boolean(),
    gutters: z.boolean(),
    installation: z.boolean(),
  }),
  partitions: z.array(partitionSchema).max(12).optional(),
  rooms: z.array(roomSchema).max(169).optional(),
  furniture: z.array(furnitureSchema).max(60).optional(),
  walls: z.array(drawnWallSchema).max(40).optional(),
  footprint: footprintSchema.optional(),
  extension: extensionSchema.optional(),
})


const floorSchema = cabinConfigBaseSchema.pick({
  dimensions: true, wallThicknessMm: true, cornerJoint: true,
  openings: true, finishes: true, extension: true, partitions: true, rooms: true, furniture: true, walls: true, footprint: true,
}).extend({
  id: z.string().min(1).max(80),
  name: z.string().max(80),
  visible: z.boolean(),
  slabThicknessM: finite(0.08, 0.5),
})
const buildingSchema = z.object({
  stairs: z.array(stairSchema).max(6).optional(),
  activeFloorId: z.string().min(1).max(80),
  floors: z.array(floorSchema).min(1).max(3),
}).superRefine((building, ctx) => {
  const ids = building.floors.map((f) => f.id)
  if (new Set(ids).size !== ids.length || !ids.includes(building.activeFloorId)) {
    ctx.addIssue({ code: 'custom', message: 'Identificatori dei piani non validi' })
  }
  for (const stair of building.stairs ?? []) {
    const from = ids.indexOf(stair.fromFloorId)
    if (from < 0 || ids.indexOf(stair.toFloorId) !== from + 1) ctx.addIssue({ code: 'custom', message: 'Collegamento scala non valido' })
  }
  for (const floor of building.floors) {
    if (floor.footprint && footprintErrors(floor.footprint, floor.dimensions.widthM, floor.dimensions.depthM).length) ctx.addIssue({ code: 'custom', message: 'Impronta non valida' })
  }
  for (const floor of building.floors) {
    for (const wall of floor.partitions ?? []) {
      const span = wall.axis === 'x' ? floor.dimensions.widthM : floor.dimensions.depthM
      if (Math.abs(wall.positionM) + wall.thicknessM / 2 >= span / 2 - floor.wallThicknessMm / 1000) ctx.addIssue({ code: 'custom', message: 'Parete interna fuori dai confini' })
    }
  }
  const entityIds = [
    ...(building.stairs ?? []).map((stair) => stair.id),
    ...building.floors.flatMap((floor) => [
      ...floor.openings.map((o) => o.id),
      ...(floor.partitions ?? []).flatMap((p) => [p.id, ...(p.door ? [p.door.id] : [])]),
      ...(floor.rooms ?? []).map((r) => r.id),
      ...(floor.furniture ?? []).map((f) => f.id),
      ...(floor.walls ?? []).flatMap((w) => [w.id, ...(w.openings ?? []).map((o) => o.id)]),
    ]),
  ]
  if (new Set(entityIds).size !== entityIds.length) ctx.addIssue({ code: 'custom', message: 'Identificatori architettonici duplicati' })
  for (const floor of building.floors) {
    for (const p of floor.partitions ?? []) {
      if (!p.door) continue
      const span = p.axis === 'x' ? floor.dimensions.depthM : floor.dimensions.widthM
      if (Math.abs(p.door.positionM) + p.door.widthM / 2 > span / 2 - floor.wallThicknessMm / 1000) ctx.addIssue({ code: 'custom', message: 'Varco interno fuori dai confini' })
    }
    for (const w of floor.walls ?? []) {
      if (wallErrors(undefined, floor, w).length) ctx.addIssue({ code: 'custom', message: 'Parete disegnata non valida' })
    }
    for (const f of floor.furniture ?? []) {
      if (Math.abs(f.xM) > floor.dimensions.widthM / 2 || Math.abs(f.zM) > floor.dimensions.depthM / 2) ctx.addIssue({ code: 'custom', message: 'Arredo fuori dai confini' })
    }
    for (const r of floor.rooms ?? []) {
      if (r.x0 < -floor.dimensions.widthM / 2 || r.x1 > floor.dimensions.widthM / 2 || r.z0 < -floor.dimensions.depthM / 2 || r.z1 > floor.dimensions.depthM / 2) ctx.addIssue({ code: 'custom', message: 'Stanza fuori dai confini' })
    }
  }
})
const buildingConfigSchema = cabinConfigBaseSchema.extend({ building: buildingSchema.optional() })



export const cabinConfigSchema = z.preprocess((input) => {
  if (input && typeof input === 'object' && !Array.isArray(input)) {
    const out = { ...(input as Record<string, unknown>) }
    if (out.schemaVersion === 1 || out.schemaVersion === 2) out.schemaVersion = CABIN_SCHEMA_VERSION
    if (out.extension === null) delete out.extension
    return out
  }
  return input
}, buildingConfigSchema)

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string }

export function parseCabinConfig(input: unknown): ParseResult<CabinConfiguration> {
  const res = cabinConfigSchema.safeParse(input)
  if (!res.success) {
    const first = res.error.issues[0]
    return { ok: false, error: first ? `${first.path.join('.') || 'configurazione'}: ${first.message}` : 'Configurazione non valida' }
  }
  return { ok: true, value: projectFloor(res.data as CabinConfiguration) }
}

export function serializeCabinConfig(cfg: CabinConfiguration): string {
  return JSON.stringify(cfg, null, 2)
}

export function deserializeCabinConfig(text: string): ParseResult<CabinConfiguration> {
  try {
    return parseCabinConfig(JSON.parse(text))
  } catch {
    return { ok: false, error: 'JSON non leggibile' }
  }
}
