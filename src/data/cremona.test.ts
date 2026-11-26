import { expect, it } from 'vitest'
import { CREMONA_PRODUCT_ID, CREMONA_REFERENCE, createCremonaConfig } from './cremona'
import { instantiateOfficialProduct } from './templates'
import { parseCabinConfig } from '@/domain/cabin/schema'
import { buildRoofSlabs, gableTimbers, rearRoofOverhang, roofSurfaceArea, totalHeight } from '@/domain/geometry/roofs'
import { resolveHoles } from '@/domain/geometry/openings'
import { roofHeightAt, wallTopProfile } from '@/domain/geometry/walls'
import { validateConfiguration } from '@/domain/validation/validate'

it('loads the Cremona catalog geometry and round trips through project parsing', () => {
  const config = instantiateOfficialProduct(CREMONA_PRODUCT_ID)
  expect(createCremonaConfig()).toEqual(createCremonaConfig())
  expect(config.dimensions).toEqual({ widthM: 1.5, depthM: 2, wallHeightM: 2 })
  expect(config.wallThicknessMm).toBe(28)
  expect(totalHeight(config)).toBeCloseTo(2.3)
  expect(validateConfiguration(config).issues.filter((issue) => issue.severity === 'error')).toEqual([])
  expect(parseCabinConfig(JSON.parse(JSON.stringify(config))).ok).toBe(true)
  for (const opening of config.openings) {
    const [hole] = resolveHoles(config, opening.wall, wallTopProfile(config, opening.wall, true))
    expect(hole!.u1 - hole!.u0).toBeCloseTo(opening.widthM)
    expect(hole!.v1 - hole!.v0).toBeCloseTo(opening.heightM)
  }
})

it('keeps drawing clearance and foundation measurements separate from nominal size', () => {
  const { published, drawing } = CREMONA_REFERENCE
  expect(drawing.clearWidthMm).not.toBe(published.clearWidthMm)
  expect(Math.hypot(drawing.foundationWidthMm, drawing.foundationDepthMm)).toBeCloseTo(2220.36, 2)
})

it('builds the deeper front canopy and includes it in the roof area', () => {
  const config = createCremonaConfig()
  const slabs = buildRoofSlabs(config)
  const corners = slabs.flatMap((slab) => slab.corners)
  expect(slabs.every((slab) => slab.thicknessM === 0.02)).toBe(true)
  expect(Math.max(...corners.map((corner) => corner[2]))).toBeCloseTo(1.4)
  expect(Math.min(...corners.map((corner) => corner[2]))).toBeCloseTo(-(config.dimensions.depthM / 2 + rearRoofOverhang(config)))
  expect(rearRoofOverhang(config)).toBeLessThan(0.1)
  expect(roofSurfaceArea(config)).toBeCloseTo(1.9 * (config.dimensions.depthM + rearRoofOverhang(config) + 0.4) * Math.hypot(1, 0.4))
})

it('hangs stepped log-end brackets from the front wall under the canopy', () => {
  const config = createCremonaConfig()
  const timbers = gableTimbers(config)
  const wallFace = config.dimensions.depthM / 2
  const roofFront = wallFace + 0.4
  expect(timbers).toHaveLength(7)
  for (const { center: [x, y, z], size: [width, height, length] } of timbers) {
    expect(z - length / 2).toBeLessThan(wallFace) // anchored in the front wall
    expect(z + length / 2).toBeLessThan(roofFront) // stops short of the fascia
    expect(z + length / 2).toBeGreaterThan(wallFace + 0.05) // visibly projects
    expect(y + height / 2).toBeLessThanOrEqual(roofHeightAt(config, Math.abs(x) + width / 2, z) + 1e-9)
    expect(Math.abs(x) + width / 2).toBeLessThanOrEqual(config.dimensions.widthM / 2 + 1e-9)
  }
  expect(gableTimbers({ ...config, roof: { ...config.roof, frontOverhangM: 0.05 } })).toEqual([])
  expect(gableTimbers({ ...config, roof: { ...config.roof, type: 'mono' } })).toEqual([])
})
