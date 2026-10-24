import { describe, expect, it } from 'vitest'
import { presetOf } from '@/data/openingCatalog'
import { makeConfig, win, door } from '@/tests/helpers'
import { calculateEstimate } from './calculate'
import { DEMO_PRICING, cloneDemoPricing } from './demo-pricing'
import { applyMarkup, eurosToCents } from './money'
import { parsePricingConfig, pricingOrDefault } from './schema'
import { calculateQuantities } from '@/domain/geometry/quantities'
import type { PricingConfig } from './types'

const price = (cfg = makeConfig(), p: PricingConfig = DEMO_PRICING) => calculateEstimate(cfg, p)
const line = (b: ReturnType<typeof price>, id: string) => b.lines.find((l) => l.id === id)

describe('money', () => {
  it('applies markup on cost and margin on price correctly', () => {
    expect(applyMarkup(10000, 30, 'on-cost')).toBe(13000)
    expect(applyMarkup(7000, 30, 'margin-on-price')).toBe(10000)
    expect(() => applyMarkup(100, 100, 'margin-on-price')).toThrow()
    expect(eurosToCents(19.99)).toBe(1999)
  })
})

describe('pricing engine', () => {
  it('is deterministic', () => {
    const cfg = makeConfig()
    expect(price(cfg)).toEqual(price(cfg))
  })

  it('wider cabin increases wall, floor and roof quantities and the total', () => {
    const a = makeConfig({ dimensions: { widthM: 5 } })
    const b = makeConfig({ dimensions: { widthM: 7 } })
    const [qa, qb] = [calculateQuantities(a), calculateQuantities(b)]
    expect(qb.netWallAreaM2).toBeGreaterThan(qa.netWallAreaM2)
    expect(qb.floorAreaM2).toBeGreaterThan(qa.floorAreaM2)
    expect(qb.roofSurfaceAreaM2).toBeGreaterThan(qa.roofSurfaceAreaM2)
    expect(price(b).totalCents).toBeGreaterThan(price(a).totalCents)
  })

  it('uses the demo rate that matches the wall thickness', () => {
    for (const t of [28, 35, 45, 58] as const) {
      const cfg = makeConfig({ wallThicknessMm: t })
      const q = calculateQuantities(cfg)
      expect(line(price(cfg), 'walls:net-area')!.costCents).toBe(Math.round(eurosToCents(DEMO_PRICING.wallRatePerM2[t]) * q.netWallAreaM2))
    }
    expect(price(makeConfig({ wallThicknessMm: 58 })).totalCents).toBeGreaterThan(price(makeConfig({ wallThicknessMm: 28 })).totalCents)
  })

  it('an extra window only changes windows (and the wall area it removes)', () => {
    const base = makeConfig({ openings: [door('d', 'front', 1)] })
    const more = makeConfig({ openings: [door('d', 'front', 1), win('w', 'left', 1)] })
    const [a, b] = [price(base), price(more)]
    expect(line(a, 'opening:window-standard')).toBeUndefined()
    expect(line(b, 'opening:window-standard')!.quantity).toBe(1)
    expect(b.categories.find((c) => c.category === 'windows')!.costCents).toBeGreaterThan(0)
    expect(b.categories.find((c) => c.category === 'doors')!.costCents).toBe(a.categories.find((c) => c.category === 'doors')!.costCents)
    expect(b.categories.find((c) => c.category === 'floor')!.costCents).toBe(a.categories.find((c) => c.category === 'floor')!.costCents)
  })

  it('removing an opening lowers its category cost', () => {
    const cfg = makeConfig()
    const fewer = { ...cfg, openings: cfg.openings.filter((o) => o.kind !== 'window') }
    expect(price(fewer).categories.find((c) => c.category === 'windows')).toBeUndefined()
  })

  it('roof changes affect roof area and price', () => {
    const g = makeConfig({ roof: { type: 'gable', pitchDeg: 22 } })
    const steep = makeConfig({ roof: { type: 'gable', pitchDeg: 35 } })
    const mono = makeConfig({ roof: { type: 'mono', pitchDeg: 22 } })
    expect(calculateQuantities(steep).roofSurfaceAreaM2).toBeGreaterThan(calculateQuantities(g).roofSurfaceAreaM2)
    const roof = (c: typeof g) => price(c).categories.find((x) => x.category === 'roof')!.costCents
    expect(roof(steep)).toBeGreaterThan(roof(g))
    expect(roof(mono)).toBeLessThan(roof(g))
    expect(makeConfig({ roof: { covering: 'steel-moro' } })).toBeTruthy()
    expect(roof(makeConfig({ roof: { covering: 'steel-moro' } }))).toBeGreaterThan(roof(g))
  })

  it('computes markup and VAT consistently without double counting', () => {
    const b = price()
    expect(b.totalCostCents).toBe(b.categories.reduce((s, c) => s + c.costCents, 0))
    expect(b.subtotalCents).toBe(b.totalCostCents + b.totalMarkupCents)
    expect(b.vatCents).toBe(Math.round((b.subtotalCents * 22) / 100))
    expect(b.totalCents).toBe(b.subtotalCents + b.vatCents)
    const noVat = cloneDemoPricing(); noVat.vat.enabled = false
    const nb = price(makeConfig(), noVat)
    expect(nb.vatCents).toBe(0)
    expect(nb.totalCents).toBe(nb.subtotalCents)
    expect(nb.subtotalCents).toBe(b.subtotalCents)
  })

  it('uniform 25% markup on cost yields cost × 1.25 per line; margin-on-price differs', () => {
    const p = cloneDemoPricing()
    for (const k of Object.keys(p.markup.percentByCategory) as (keyof typeof p.markup.percentByCategory)[]) p.markup.percentByCategory[k] = 25
    const on = price(makeConfig(), p)
    for (const l of on.lines) expect(l.priceCents).toBe(Math.round(l.costCents * 1.25))
    p.markup.method = 'margin-on-price'
    const m = price(makeConfig(), p)
    expect(m.subtotalCents).toBeGreaterThan(on.subtotalCents)
    expect(m.effectiveMarginPercent).toBeCloseTo(25, 0)
  })

  it('a changed material rate propagates to the estimate', () => {
    const p = cloneDemoPricing(); p.wallRatePerM2[45] += 10
    const cfg = makeConfig({ wallThicknessMm: 45 })
    const q = calculateQuantities(cfg)
    const delta = price(cfg, p).totalCents - price(cfg).totalCents
    expect(delta).toBeGreaterThan(Math.round(1000 * q.netWallAreaM2))
  })

  it('optional accessories add lines only when selected', () => {
    const cfg = makeConfig()
    expect(line(price(cfg), 'accessories:gutters')).toBeUndefined()
    const on = { ...cfg, accessories: { woodTreatment: true, gutters: true, installation: true } }
    const b = price(on)
    for (const id of ['accessories:gutters', 'accessories:wood-treatment', 'services:installation']) expect(line(b, id)).toBeDefined()
    expect(b.totalCents).toBeGreaterThan(price(cfg).totalCents)
  })

  it('glazing quality scales the window cost only', () => {
    const cfg = makeConfig()
    const prem = { ...cfg, finishes: { ...cfg.finishes, glazing: 'premium' as const } }
    const win = presetOf(cfg.openings.find((o) => o.kind === 'window')!.variant).group
    expect(line(price(prem), `opening:${win}`)!.costCents).toBeGreaterThan(line(price(cfg), `opening:${win}`)!.costCents)
    expect(line(price(prem), 'opening:door-single')!.costCents).toBe(line(price(cfg), 'opening:door-single')!.costCents)
  })
})

describe('pricing configuration validation', () => {
  it('accepts the demo defaults', () => {
    expect(parsePricingConfig(DEMO_PRICING).ok).toBe(true)
  })

  it('rejects negative, non-finite and excessive values', () => {
    const neg = cloneDemoPricing(); neg.wallRatePerM2[45] = -1
    expect(parsePricingConfig(neg).ok).toBe(false)
    const inf = cloneDemoPricing(); inf.services.transportFlat = Infinity
    expect(parsePricingConfig(inf).ok).toBe(false)
    const big = cloneDemoPricing(); big.markup.percentByCategory.walls = 1000
    expect(parsePricingConfig(big).ok).toBe(false)
    const margin = cloneDemoPricing(); margin.markup.method = 'margin-on-price'; margin.markup.percentByCategory.walls = 100
    expect(parsePricingConfig(margin).ok).toBe(false)
  })

  it('falls back to defaults for corrupted data, restoring the original rates', () => {
    expect(pricingOrDefault({ garbage: true })).toEqual(DEMO_PRICING)
    expect(pricingOrDefault(null)).toEqual(DEMO_PRICING)
  })
})

describe('garage door', () => {
  it('costs the fixed demo rate of 508,62 € at its default size', () => {
    const cfg = makeConfig({ openings: [{ id: 'g', kind: 'door', variant: 'door-garage', wall: 'front', widthM: 2.37, heightM: 2.09, offsetM: 1, sillHeightM: 0 }] })
    const line = calculateEstimate(cfg, DEMO_PRICING).lines.find((l) => l.id === 'opening:door-garage')!
    expect(line.costCents).toBe(50862)
  })
})
