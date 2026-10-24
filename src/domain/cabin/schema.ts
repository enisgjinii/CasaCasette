import { z } from 'zod'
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
  wall: z.enum(WALL_IDS),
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
  }),
  finishId: z.string().max(64).optional(),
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
  roof: z.object({
    type: z.enum(ROOF_TYPES),
    pitchDeg: finite(1, 60),
    overhangM: finite(0, 3),
    covering: z.enum(ROOF_COVERINGS),
    highSide: z.enum(WALL_IDS),
  }),
  openings: z.array(openingSchema).max(OPENING_RULES.maxOpenings),
  finishes: z.object({
    glazing: z.enum(GLAZINGS),
    floorThicknessMm: literalUnion(FLOOR_THICKNESSES_MM),
    woodTone: z.enum(WOOD_TONES),
    frame: z.enum(FRAME_FINISHES).default('natural'),
    glassTint: z.enum(GLASS_TINTS).default('clear'),
  }),
  accessories: z.object({
    woodTreatment: z.boolean(),
    gutters: z.boolean(),
    installation: z.boolean(),
  }),
  extension: extensionSchema.optional(),
})



export const cabinConfigSchema = z.preprocess((input) => {
  if (input && typeof input === 'object' && !Array.isArray(input)) {
    const out = { ...(input as Record<string, unknown>) }
    if (out.schemaVersion === 1) out.schemaVersion = CABIN_SCHEMA_VERSION
    if (out.extension === null) delete out.extension
    return out
  }
  return input
}, cabinConfigBaseSchema)

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string }

export function parseCabinConfig(input: unknown): ParseResult<CabinConfiguration> {
  const res = cabinConfigSchema.safeParse(input)
  if (!res.success) {
    const first = res.error.issues[0]
    return { ok: false, error: first ? `${first.path.join('.') || 'configurazione'}: ${first.message}` : 'Configurazione non valida' }
  }
  return { ok: true, value: res.data as CabinConfiguration }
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
