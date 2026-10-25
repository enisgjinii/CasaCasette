import type { CabinConfiguration, Opening } from '@/domain/cabin/types'
import { RATE_GROUPS, presetOf } from '@/data/openingCatalog'
import type { CabinQuantities } from '@/domain/geometry/quantities'
import { eurosToCents } from './money'
import type { CostCategory, PricingConfig } from './types'

export interface RuleContext {
  config: CabinConfiguration
  quantities: CabinQuantities
  pricing: PricingConfig
}

export interface RuleResult {
  quantity: number
  unit: 'm²' | 'm' | 'pz' | 'forfait'
  /** Raw cost in integer cents (before markup). */
  costCents: number
}

/**
 * A pricing rule turns the configuration + derived quantities into one cost line.
 * The demo rules below read the editable `PricingConfig`; a future rule set translated from
 * CasaCasette's Excel workbook implements the same interface (see excel-mapping.ts).
 * Returning `null` means the rule does not apply to this configuration.
 */
export interface PricingRule {
  id: string
  category: CostCategory
  evaluate(ctx: RuleContext): RuleResult | null
}

const rate = (eur: number, qty: number) => Math.round(eurosToCents(eur) * qty)

function openingCostCents(ctx: RuleContext, o: Opening): number {
  const preset = presetOf(o.variant)
  const r = ctx.pricing.openings[preset.group]
  const area = o.widthM * o.heightM
  const base = eurosToCents(r.fixed) + eurosToCents(r.perM2) * area
  const glazed = o.kind === 'window' || preset.group === 'door-glazed' || preset.group === 'door-sliding'
  return Math.round(base * (glazed ? ctx.pricing.glazingMultiplier[ctx.config.finishes.glazing] : 1))
}

const openingRules: PricingRule[] = RATE_GROUPS.map((group) => ({
  id: `opening:${group}`,
  category: group.startsWith('door') ? 'doors' : 'windows',
  evaluate(ctx) {
    const items = ctx.config.openings.filter((o) => presetOf(o.variant).group === group)
    if (!items.length) return null
    return { quantity: items.length, unit: 'pz', costCents: items.reduce((s, o) => s + openingCostCents(ctx, o), 0) }
  },
}))

export const demoRules: PricingRule[] = [
  {
    id: 'walls:partitions', category: 'walls',
    evaluate: ({ config, quantities, pricing }) => quantities.partitionVolumeM3
      ? { quantity: quantities.partitionVolumeM3 / (config.wallThicknessMm / 1000), unit: 'm²', costCents: rate(pricing.wallRatePerM2[config.wallThicknessMm], quantities.partitionVolumeM3 / (config.wallThicknessMm / 1000)) }
      : null,
  },
  {
    id: 'floor:stair-timber', category: 'floor',
    evaluate: ({ config, quantities, pricing }) => quantities.stairTimberAreaM2
      ? { quantity: quantities.stairTimberAreaM2, unit: 'm²', costCents: rate(pricing.floorRatePerM2[config.finishes.floorThicknessMm], quantities.stairTimberAreaM2) }
      : null,
  },
  {
    id: 'walls:net-area',
    category: 'walls',
    evaluate: ({ config, quantities, pricing }) => ({
      quantity: quantities.netWallAreaM2,
      unit: 'm²',
      costCents: rate(pricing.wallRatePerM2[config.wallThicknessMm], quantities.netWallAreaM2),
    }),
  },
  {
    id: 'floor:area',
    category: 'floor',
    evaluate: ({ config, quantities, pricing }) => ({
      quantity: quantities.floorDeckAreaM2 ?? quantities.floorAreaM2,
      unit: 'm²',
      costCents: rate(pricing.floorRatePerM2[config.finishes.floorThicknessMm], quantities.floorDeckAreaM2 ?? quantities.floorAreaM2),
    }),
  },
  {
    id: 'roof:structure',
    category: 'roof',
    evaluate: ({ config, quantities, pricing }) => ({
      quantity: quantities.roofSurfaceAreaM2,
      unit: 'm²',
      costCents: rate(pricing.roofStructureRatePerM2[config.roof.type], quantities.roofSurfaceAreaM2),
    }),
  },
  {
    id: 'roof:covering',
    category: 'roof',
    evaluate: ({ config, quantities, pricing }) => ({
      quantity: quantities.roofSurfaceAreaM2,
      unit: 'm²',
      costCents: rate(pricing.roofCoveringRatePerM2[config.roof.covering], quantities.roofSurfaceAreaM2),
    }),
  },
  ...openingRules,
  {
    id: 'accessories:wood-treatment',
    category: 'accessories',
    evaluate: ({ config, quantities, pricing }) =>
      config.accessories.woodTreatment
        ? { quantity: quantities.netWallAreaM2, unit: 'm²', costCents: rate(pricing.accessories.woodTreatmentPerM2, quantities.netWallAreaM2) }
        : null,
  },
  {
    id: 'accessories:gutters',
    category: 'accessories',
    evaluate: ({ config, quantities, pricing }) =>
      config.accessories.gutters
        ? { quantity: quantities.gutterLengthM, unit: 'm', costCents: rate(pricing.accessories.guttersPerM, quantities.gutterLengthM) }
        : null,
  },
  {
    id: 'services:installation',
    category: 'services',
    evaluate: ({ config, quantities, pricing }) =>
      config.accessories.installation
        ? { quantity: quantities.floorAreaM2, unit: 'm²', costCents: rate(pricing.services.installationPerM2Floor, quantities.floorAreaM2) }
        : null,
  },
  {
    id: 'services:transport',
    category: 'services',
    evaluate: ({ pricing }) => ({ quantity: 1, unit: 'forfait', costCents: eurosToCents(pricing.services.transportFlat) }),
  },
  {
    id: 'extension:deck',
    category: 'extension',
    evaluate: ({ config, quantities, pricing }) => {
      const ext = config.extension
      if (!ext) return null
      const q = quantities.extension
      if (!q) return null
      return { quantity: q.deckAreaM2, unit: 'm²', costCents: rate(pricing.extension.deckRatePerM2, q.deckAreaM2) }
    },
  },
  {
    id: 'extension:roof',
    category: 'extension',
    evaluate: ({ config, quantities, pricing }) => {
      const ext = config.extension
      if (!ext || !ext.covered) return null
      const q = quantities.extension
      if (!q || q.roofAreaM2 <= 0) return null
      return { quantity: q.roofAreaM2, unit: 'm²', costCents: rate(pricing.extension.roofRatePerM2, q.roofAreaM2) }
    },
  },
  {
    id: 'extension:railing',
    category: 'extension',
    evaluate: ({ config, quantities, pricing }) => {
      const ext = config.extension
      if (!ext || !ext.railing.enabled) return null
      const q = quantities.extension
      if (!q || q.railingLengthM <= 0) return null
      return { quantity: q.railingLengthM, unit: 'm', costCents: rate(pricing.extension.railingRatePerM, q.railingLengthM) }
    },
  },
  {
    id: 'extension:posts',
    category: 'extension',
    evaluate: ({ config, quantities, pricing }) => {
      const ext = config.extension
      if (!ext) return null
      const q = quantities.extension
      if (!q) return null
      return { quantity: q.postCount, unit: 'pz', costCents: Math.round(eurosToCents(pricing.extension.postRateEach) * q.postCount) }
    },
  },
]
