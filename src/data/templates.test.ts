import { carportFrame, caravanShelter, sidePorchFrame } from '@/domain/geometry/shelter'
import { levelsOf } from '@/domain/building/levels'
import { floorPlanSvg } from '@/domain/building/planExport'
import { calculateQuantities } from '@/domain/geometry/quantities'
import { parseCabinConfig } from '@/domain/cabin/schema'
import { buildRoofSlabs, frontRoofOverhang, totalHeight } from '@/domain/geometry/roofs'
import { DIMENSION_LIMITS } from '@/data/limits'
import { deckPieces, LOG_CAP_WIDTH, logRailingPlan } from '@/components/viewer/deckGeometry'

import { describe, expect, it } from 'vitest'
import { validateConfiguration } from '@/domain/validation/validate'
import { OFFICIAL_PRODUCTS, SITE_CATALOG, TEMPLATES, TEMPLATE_CONFIGS, instantiateOfficialProduct, instantiateTemplate } from './templates'
import { presetOf } from './openingCatalog'

describe('starting templates', () => {
  it.each(['3x5', '4x6', '5x6', '6x6'])('models the %s carport as six posts with no deck or walls', (size) => {
    const config = instantiateOfficialProduct(`tettoia-carport-${size}`)
    expect(config.carport?.postSizeM).toBe(size === '3x5' ? 0.088 : 0.135)
    expect(carportFrame(config).posts).toHaveLength(6)
    expect(config.openings).toEqual([])
    expect(calculateQuantities(config)).toMatchObject({ floorDeckAreaM2: 0, netWallAreaM2: 0 })
    expect(parseCabinConfig(JSON.parse(JSON.stringify(config))).ok).toBe(true)
  })

  it('uses the published caravan bay and stable floor specification', () => {
    const camper = instantiateOfficialProduct('preingresso-roulotte-470x320')
    expect(camper.dimensions).toMatchObject({ widthM: 3.2, depthM: 4.7 })
    expect(caravanShelter(camper)?.bay.dimensions).toMatchObject({ widthM: 2.5, depthM: 4.7 })
    const stable = instantiateOfficialProduct('box-cavalli-7x3')
    expect(stable.partitions).toHaveLength(1)
    expect(stable.openings.filter((opening) => opening.variant === 'door-stable')).toHaveLength(2)
    expect(calculateQuantities(stable).floorDeckAreaM2).toBe(0)
  })

  it('keeps the Piacenza side porch under the cabin roof through saving, sizing and plan export', () => {
    const config = instantiateOfficialProduct('casetta-piacenza-3x2-5-portic-2-5')
    expect(config.leftPorchM).toBe(2.5)
    expect(config.openings).toContainEqual(expect.objectContaining({ variant: 'door-double-clear', widthM: 1.44, heightM: 1.8 }))
    expect(totalHeight(config)).toBeCloseTo(2.25)
    const saved = parseCabinConfig(JSON.parse(JSON.stringify(config)))
    expect(saved).toMatchObject({ ok: true, value: { leftPorchM: 2.5 } })
    for (const widthM of [3, 4]) {
      const sized = { ...config, dimensions: { ...config.dimensions, widthM } }
      const [slab] = buildRoofSlabs(sized)
      const edge = -widthM / 2 - 2.5
      expect(slab?.corners[0][0]).toBeCloseTo(edge - sized.roof.overhangM)
      const { posts, rafters } = sidePorchFrame(sized)
      expect(posts).toHaveLength(2)
      for (const post of posts) expect(post.x - post.size / 2).toBeCloseTo(edge)
      for (const rafter of rafters) expect(rafter.to[0]).toBeCloseTo(-widthM / 2)
      const quantities = calculateQuantities(sized)
      expect(quantities.floorAreaM2).toBeCloseTo(widthM * sized.dimensions.depthM)
      expect(quantities.roofSurfaceAreaM2).toBeGreaterThan(calculateQuantities({ ...sized, leftPorchM: undefined }).roofSurfaceAreaM2)
    }
    expect(floorPlanSvg(config, levelsOf(config).floors[0]!, 'Plan', 'Concept')).toContain('viewBox="-3.4 ')
  })

  it('keeps all five Pescara windows and its deeper front overhang', () => {
    const config = instantiateOfficialProduct('casetta-pescara-6x4')
    expect(config.openings.filter((opening) => opening.kind === 'window')).toHaveLength(5)
    expect(frontRoofOverhang(config)).toBe(0.6)
  })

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

  it('keeps roof and deck geometry well formed across every official and built-in template', () => {
    const seeds = [...Object.values(TEMPLATE_CONFIGS), ...SITE_CATALOG.map(({ id }) => instantiateOfficialProduct(id))]
    for (const config of seeds) {
      const annex = caravanShelter(config)
      for (const roof of [config, ...(annex ? [annex.bay] : [])]) {
        const slabs = buildRoofSlabs(roof)
        expect(slabs.length, config.name).toBeGreaterThan(0)
        for (const slab of slabs) {
          const [a, b, c] = slab.corners
          const area = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])
          expect(Math.abs(area), config.name).toBeGreaterThan(0)
          expect(slab.thicknessM, config.name).toBeGreaterThan(0)
        }
      }
      if (!config.extension) continue
      for (const elevation of [config.extension.deckElevationM, 0, 0.35]) {
        const { deck, rim } = deckPieces({ ...config.extension, deckElevationM: elevation }, -0.032)
        const pieces = [deck, ...rim]
        expect(rim).toHaveLength(3)
        for (const [index, a] of pieces.entries()) {
          expect(a.size.every((value) => value > 0), config.name).toBe(true)
          for (const b of pieces.slice(0, index)) {
            const overlap = a.position.every((value, axis) =>
              Math.abs(value - b.position[axis]!) < (a.size[axis]! + b.size[axis]!) / 2 - 1e-8)
            expect(overlap, config.name).toBe(false)
          }
        }
      }
    }
  })

  it('joins the playhouse rail caps without stacking the same top surface', () => {
    const config = instantiateOfficialProduct('casetta-per-bambini-182x254')
    const extension = config.extension!
    const plan = logRailingPlan(0, extension.widthM, extension.depthM, extension.railing.entryGapM)
    expect(plan.frontPosts).toHaveLength(4)
    expect(plan.capRuns[1]![0]! - plan.capRuns[0]![1]!).toBeCloseTo(extension.railing.entryGapM)
    expect(plan.sideCapEnd).toBeCloseTo(plan.front - LOG_CAP_WIDTH / 2)
    const closed = logRailingPlan(0, extension.widthM, extension.depthM, 0)
    expect(closed.frontPosts).toHaveLength(2)
    expect(closed.capRuns).toEqual([[0, extension.widthM]])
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
    if (id === 'casetta-venezia-3x3') {
      expect(cfg.footprint).toMatchObject({ notchXM: 1.1, notchZM: 1.1 })
      expect(cfg.roof.boardThicknessM).toBe(0.02)
    }
    expect(cfg.openings.filter((opening) => opening.kind === 'window')).toHaveLength(windowCount)
    expect(cfg.openings.filter((opening) => opening.kind === 'door')).toMatchObject([
      { wall: 'corner', variant: 'door-double-glazed', widthM: doorWidth, heightM: 1.77 },
    ])
    expect(validateConfiguration(cfg).openingIssues).toEqual({})
  })
})

it('builds the porch room from its own dimensions, not the mistyped 7100 cm width', () => {
  const config = instantiateOfficialProduct('casetta-3x3-70-portico-4')
  expect(config.dimensions).toMatchObject({ widthM: 3, depthM: 3.7 })
  expect(config.leftPorchM).toBe(4)
  expect(config.openings.map((o) => o.wall)).toEqual(['left', 'left', 'front'])
  expect(validateConfiguration(config).valid).toBe(true)
  expect(parseCabinConfig(JSON.parse(JSON.stringify(config))).ok).toBe(true)
})
