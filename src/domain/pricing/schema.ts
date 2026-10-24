import { z } from 'zod'
import { RATE_GROUPS, type RateGroup } from '@/data/openingCatalog'
import { COST_CATEGORIES, PRICING_SCHEMA_VERSION, type PricingConfig } from './types'
import { DEMO_PRICING } from './demo-pricing'

const eur = z.number().finite().min(0).max(100_000)
const pct = z.number().finite().min(0).max(300)

const rec = <K extends string>(keys: readonly K[], v: z.ZodType<number>) =>
  z.object(Object.fromEntries(keys.map((k) => [k, v])) as Record<K, z.ZodType<number>>)

const pricingConfigBaseSchema = z
  .object({
    schemaVersion: z.literal(PRICING_SCHEMA_VERSION),
    wallRatePerM2: rec(['28', '35', '45', '58'], eur),
    floorRatePerM2: rec(['19', '28'], eur),
    roofStructureRatePerM2: rec(['gable', 'mono'], eur),
    roofCoveringRatePerM2: rec(['timber', 'shingles-red', 'shingles-green', 'steel-moro'], eur),
    openings: z.object(Object.fromEntries(RATE_GROUPS.map((g) => [g, z.object({ fixed: eur, perM2: eur })])) as Record<RateGroup, z.ZodObject<{ fixed: typeof eur; perM2: typeof eur }>>),
    glazingMultiplier: rec(['single', 'double', 'premium'], z.number().finite().min(0.1).max(5)),
    accessories: z.object({ woodTreatmentPerM2: eur, guttersPerM: eur }),
    services: z.object({ installationPerM2Floor: eur, transportFlat: eur }),
    extension: z.object({ deckRatePerM2: eur, roofRatePerM2: eur, railingRatePerM: eur, postRateEach: eur }),
    markup: z.object({
      method: z.enum(['on-cost', 'margin-on-price']),
      percentByCategory: rec(COST_CATEGORIES, pct),
    }),
    vat: z.object({ enabled: z.boolean(), percent: z.number().finite().min(0).max(100) }),
  })
  .superRefine((cfg, ctx) => {
    if (cfg.markup.method === 'margin-on-price') {
      for (const c of COST_CATEGORIES) {
        if (cfg.markup.percentByCategory[c] >= 100) {
          ctx.addIssue({ code: 'custom', path: ['markup', 'percentByCategory', c], message: 'Il margine sul prezzo deve essere inferiore al 100%' })
        }
      }
    }
  })


export const pricingConfigSchema = z.preprocess((input) => {
  if (input && typeof input === 'object' && !Array.isArray(input)) {
    const out = { ...(input as Record<string, unknown>) }
    if (out.schemaVersion === 2) {
      out.schemaVersion = PRICING_SCHEMA_VERSION
      const demo = DEMO_PRICING
      out.extension = out.extension ?? demo.extension
      if (out.markup && typeof out.markup === 'object' && out.markup !== null) {
        const m = out.markup as Record<string, unknown>
        const pb = (m.percentByCategory && typeof m.percentByCategory === 'object' && m.percentByCategory !== null) ? m.percentByCategory as Record<string, unknown> : {}
        m.percentByCategory = { ...pb, extension: pb.extension ?? demo.markup.percentByCategory.extension }
      }
    }
    return out
  }
  return input
}, pricingConfigBaseSchema)

export type PricingParseResult = { ok: true; value: PricingConfig } | { ok: false; error: string; path: string }

export function parsePricingConfig(input: unknown): PricingParseResult {
  const res = pricingConfigSchema.safeParse(input)
  if (res.success) return { ok: true, value: res.data as unknown as PricingConfig }
  const first = res.error.issues[0]
  return { ok: false, error: first?.message ?? 'Listino non valido', path: first?.path.join('.') ?? '' }
}

/** Returns a structurally complete config, falling back to demo defaults for anything invalid. */
export function pricingOrDefault(input: unknown): PricingConfig {
  const res = parsePricingConfig(input)
  return res.ok ? res.value : structuredClone(DEMO_PRICING)
}
