import { DIMENSION_LIMITS } from '@/data/limits'

import { describe, expect, it } from 'vitest'
import { validateConfiguration } from '@/domain/validation/validate'
import { OFFICIAL_PRODUCTS, SITE_CATALOG, TEMPLATES, TEMPLATE_CONFIGS, instantiateOfficialProduct, instantiateTemplate } from './templates'
import { presetOf } from './openingCatalog'

describe('starting templates', () => {
  it('exposes one descriptor and one configuration per template id', () => {
    expect(TEMPLATES.length).toBeGreaterThan(0)
    expect(Object.keys(TEMPLATE_CONFIGS).sort()).toEqual(TEMPLATES.map((t) => t.id).sort())
  })

  it.each(TEMPLATES.map((t) => t.id))('%s is a valid configuration', (id) => {
    const cfg = TEMPLATE_CONFIGS[id]
    expect(cfg.openings.length).toBeGreaterThan(0)
    const report = validateConfiguration(cfg)
    expect(report.issues.filter((i) => i.severity === 'error')).toEqual([])
    expect(report.openingIssues).toEqual({})
  })

  it('keeps the 237 × 209 garage door facing outwards', () => {
    const p = presetOf('door-garage')
    expect([Math.round(p.widthM * 100), Math.round(p.heightM * 100)]).toEqual([237, 209])
    expect(p.model?.rotate180).toBe(true)
  })

  it('instantiates a fresh project id so templates never collide in the library', () => {
    const a = instantiateTemplate('studio')
    const b = instantiateTemplate('studio')
    expect(a.id).not.toBe(b.id)
    expect(a.id).not.toBe(TEMPLATE_CONFIGS.studio.id)
    expect(a.name).toBe(b.name)
    expect(a.dimensions).toEqual(b.dimensions)
  })

  it('loads the featured CasaCasette product as a valid single-floor configuration', () => {
    expect(SITE_CATALOG.length).toBeGreaterThan(50)
    expect(OFFICIAL_PRODUCTS.length).toBeGreaterThan(10)
    const cfg = instantiateOfficialProduct('casetta-bologna-3x3')
    expect(cfg.name).toContain('Bologna')
    expect(cfg.dimensions).toMatchObject({ widthM: 3, depthM: 3 })
    expect(validateConfiguration(cfg).issues.filter((i) => i.severity === 'error')).toEqual([])
  })

  it('keeps every sitemap catalog selection inside the supported configuration limits', () => {
    for (const product of SITE_CATALOG) {
      const cfg = instantiateOfficialProduct(product.id)
      expect(cfg.dimensions.widthM, product.id).toBeGreaterThanOrEqual(DIMENSION_LIMITS.widthM.min)
      expect(cfg.dimensions.widthM, product.id).toBeLessThanOrEqual(10)
      expect(cfg.dimensions.depthM, product.id).toBeGreaterThanOrEqual(DIMENSION_LIMITS.depthM.min)
      expect(cfg.dimensions.depthM, product.id).toBeLessThanOrEqual(10)
      expect(validateConfiguration(cfg).issues.filter((i) => i.severity === 'error'), product.id).toEqual([])
    }
  })

  it.each([3, 4])('keeps all four published Bologna %s×3 openings, including both sidelights', (widthM) => {
    const cfg = instantiateOfficialProduct(`casetta-bologna-${widthM}x3`)
    expect(cfg.openings).toHaveLength(4)
    expect(cfg.openings).toMatchObject([
      { wall: 'front', variant: 'window-sidelight', widthM: 0.45, heightM: 1.8, sillHeightM: 0.05 },
      { wall: 'front', variant: 'door-double-glazed', widthM: 1.22, heightM: 1.77 },
      { wall: 'front', variant: 'window-sidelight', widthM: 0.45, heightM: 1.8, sillHeightM: 0.05 },
      { wall: 'left', variant: 'window-double-grid', widthM: 1.25, heightM: 0.78 },
    ])
    const [left, door, right] = cfg.openings
    expect(left!.offsetM + left!.widthM + right!.offsetM).toBeCloseTo(widthM)
    expect(door!.offsetM + door!.widthM / 2).toBeCloseTo(widthM / 2)
    expect(validateConfiguration(cfg).openingIssues).toEqual({})
  })

  it.each([
    ['casetta-venezia-3x3', 3, 1.11, 2],
    ['casetta-padova-2-4x2-4', 2.4, 1.29, 0],
  ] as const)('keeps the %s corner entrance and window count', (id, side, doorWidth, windowCount) => {
    const cfg = instantiateOfficialProduct(id)
    expect(cfg.dimensions).toMatchObject({ widthM: side, depthM: side })
    expect(cfg.footprint?.shape).toBe('corner')
    expect(cfg.openings.filter((opening) => opening.kind === 'window')).toHaveLength(windowCount)
    expect(cfg.openings.filter((opening) => opening.kind === 'door')).toMatchObject([
      { wall: 'corner', variant: 'door-double-glazed', widthM: doorWidth, heightM: 1.77 },
    ])
    expect(validateConfiguration(cfg).openingIssues).toEqual({})
  })
})
