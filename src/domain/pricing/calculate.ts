import { cutSlab, rectArea, stairGeometry } from '@/domain/building/stairs'
import { floorConfig, floorPlacements } from '@/domain/building/levels'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { calculateQuantities, type CabinQuantities } from '@/domain/geometry/quantities'
import { applyMarkup } from './money'
import { demoRules, type PricingRule } from './rules'
import { COST_CATEGORIES, type CategoryTotal, type LineItem, type PricingBreakdown, type PricingConfig } from './types'

/** Pipeline stages C–E: rules → costs → markup → VAT. Quantities (stage B) are computed upstream. */
export function calculateEstimate(
  config: CabinConfiguration,
  pricing: PricingConfig,
  quantities: CabinQuantities = calculateQuantities(config),
  rules: PricingRule[] = demoRules,
): PricingBreakdown {
  const method = pricing.markup.method
  const lines: LineItem[] = []
  const contexts = config.building && config.building.floors.length > 1
    ? floorPlacements(config).map(({ floor, topmost }, index) => {
      const local = floorConfig(config, floor, topmost)
      const quantities = calculateQuantities(local)
      const holes = (config.building?.stairs ?? []).filter((s) => s.toFloorId === floor.id).map((s) => stairGeometry(config, s)).filter((g) => !g.errors.length).map((g) => g.opening)
      quantities.floorDeckAreaM2 = cutSlab({ x0: -floor.dimensions.widthM / 2, x1: floor.dimensions.widthM / 2, z0: -floor.dimensions.depthM / 2, z1: floor.dimensions.depthM / 2 }, holes).reduce((s, r) => s + rectArea(r), 0)
      // Illustrative timber surface rate only; structural fabrication/installation is excluded.
      quantities.stairTimberAreaM2 = (config.building?.stairs ?? []).filter((s) => s.fromFloorId === floor.id).reduce((sum, stair) => {
        const geometry = stairGeometry(config, stair)
        return sum + geometry.boxes.reduce((s, box) => s + rectArea(box), 0) + stair.widthM * geometry.riseM
      }, 0)
      return { config: local, quantities, index, topmost, id: floor.id }
    })
    : [{ config, quantities, index: 0, topmost: true, id: '' }]
  for (const ctx of contexts) for (const rule of rules) {
    if (!ctx.topmost && (rule.category === 'roof' || rule.id === 'accessories:gutters')) continue
    if (ctx.index > 0 && rule.id === 'services:transport') continue
    const r = rule.evaluate({ config: ctx.config, quantities: ctx.quantities, pricing })
    if (!r) continue
    const pct = pricing.markup.percentByCategory[rule.category]
    lines.push({
      id: ctx.id ? `${ctx.id}/${rule.id}` : rule.id,
      category: rule.category,
      quantity: r.quantity,
      unit: r.unit,
      costCents: r.costCents,
      priceCents: applyMarkup(r.costCents, pct, method),
    })
  }

  const categories: CategoryTotal[] = COST_CATEGORIES.map((category) => {
    const own = lines.filter((l) => l.category === category)
    const costCents = own.reduce((s, l) => s + l.costCents, 0)
    const priceCents = own.reduce((s, l) => s + l.priceCents, 0)
    return { category, costCents, priceCents, markupCents: priceCents - costCents }
  }).filter((c) => c.costCents > 0 || c.priceCents > 0)

  const totalCostCents = categories.reduce((s, c) => s + c.costCents, 0)
  const subtotalCents = categories.reduce((s, c) => s + c.priceCents, 0)
  const vatCents = pricing.vat.enabled ? Math.round((subtotalCents * pricing.vat.percent) / 100) : 0

  return {
    lines,
    categories,
    totalCostCents,
    totalMarkupCents: subtotalCents - totalCostCents,
    subtotalCents,
    vatCents,
    totalCents: subtotalCents + vatCents,
    vatPercent: pricing.vat.percent,
    vatEnabled: pricing.vat.enabled,
    markupMethod: method,
    effectiveMarginPercent: subtotalCents > 0 ? ((subtotalCents - totalCostCents) / subtotalCents) * 100 : 0,
  }
}
