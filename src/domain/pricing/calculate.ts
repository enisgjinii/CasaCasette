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
  for (const rule of rules) {
    const r = rule.evaluate({ config, quantities, pricing })
    if (!r) continue
    const pct = pricing.markup.percentByCategory[rule.category]
    lines.push({
      id: rule.id,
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
