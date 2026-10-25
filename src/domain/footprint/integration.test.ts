import { describe, expect, it } from 'vitest'
import { createDefaultConfig } from '@/data/defaults'
import { addFloor, levelsOf, projectFloor, syncActiveFloor } from '@/domain/building/levels'
import { parseCabinConfig } from '@/domain/cabin/schema'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { calculateQuantities } from '@/domain/geometry/quantities'
import { buildRoofSlabs, footprintOverhang, gutterLength, roofSurfaceArea } from '@/domain/geometry/roofs'
import { calculateEstimate } from '@/domain/pricing/calculate'
import { cloneDemoPricing } from '@/domain/pricing/demo-pricing'
import { validateConfiguration } from '@/domain/validation/validate'
import { offsetArea, resolveFootprint, type FootprintSpec } from './footprint'
import { slabRects } from './segments'

const L: FootprintSpec = { shape: 'l', at: 'ne', notchXM: 3, notchZM: 2 }

/** An 8 × 6 mono-pitch cabin, optionally with an L footprint, stored the way the editor stores floors. */
function cabin(footprint?: FootprintSpec, openings = false): CabinConfiguration {
  const c = projectFloor(createDefaultConfig())
  return syncActiveFloor({
    ...c, dimensions: { ...c.dimensions, widthM: 8, depthM: 6 },
    roof: { ...c.roof, type: 'mono', highSide: 'right', overhangM: 0.4 },
    openings: openings ? c.openings : [], partitions: [], rooms: [], extension: undefined, footprint,
  })
}

describe('footprint quantities', () => {
  it('uses the polygon area and perimeter for floor and wall quantities', () => {
    const rect = calculateQuantities(cabin())
    const l = calculateQuantities(cabin(L))
    expect(rect.floorAreaM2).toBeCloseTo(48)
    expect(l.floorAreaM2).toBeCloseTo(42)
    expect(l.perimeterM).toBeCloseTo(rect.perimeterM)
    expect(l.grossWallAreaM2).toBeGreaterThan(0)
    // Mono roof rises with x: the notch at the high (east) side removes the tallest wall area.
    expect(l.grossWallAreaM2).toBeLessThan(rect.grossWallAreaM2 + 1e-6)
  })

  it('computes roof area from the grown polygon and gutters along the low-side faces', () => {
    const c = cabin(L)
    const o = c.roof.overhangM // 0.4 < 0.45 × shortest edge (2 m notch)
    const expected = (42 + 28 * o + 4 * o * o) / Math.cos((c.roof.pitchDeg * Math.PI) / 180)
    expect(roofSurfaceArea(c)).toBeCloseTo(expected)
    expect(roofSurfaceArea(cabin())).toBeCloseTo(((8 + 2 * o) * (6 + 2 * o)) / Math.cos((c.roof.pitchDeg * Math.PI) / 180))
    expect(gutterLength(c)).toBeCloseTo(6 + 2 * o)
  })

  it('builds roof slabs whose plan projection equals the grown outline, all on one mono plane', () => {
    const c = cabin(L)
    const slabs = buildRoofSlabs(c)
    const projected = slabs.reduce((s, sl) => s + (sl.corners[1][0] - sl.corners[0][0]) * (sl.corners[2][2] - sl.corners[1][2]), 0)
    const fp = resolveFootprint(L, 8, 6)!
    expect(projected).toBeCloseTo(offsetArea(fp.polygon, footprintOverhang(c, fp)))
    // Same plane: height depends only on x for a right-high mono roof.
    for (const sl of slabs) for (const [x, y] of sl.corners) expect(y).toBeCloseTo(c.dimensions.wallHeightM + (x + 4) * Math.tan((c.roof.pitchDeg * Math.PI) / 180))
  })

  it('prices the smaller floor and roof cheaper than the full rectangle', () => {
    const pricing = cloneDemoPricing()
    expect(calculateEstimate(cabin(L), pricing).subtotalCents).toBeLessThan(calculateEstimate(cabin(), pricing).subtotalCents)
  })

  it('slab rectangles exclude the notch and respect stair holes', () => {
    const c = cabin(L)
    const area = slabRects(c, []).reduce((s, r) => s + (r.x1 - r.x0) * (r.z1 - r.z0), 0)
    expect(area).toBeCloseTo(42)
    const withHole = slabRects(c, [{ x0: -1, x1: 0, z0: -1, z1: 0 }]).reduce((s, r) => s + (r.x1 - r.x0) * (r.z1 - r.z0), 0)
    expect(withHole).toBeCloseTo(41)
  })
})

describe('footprint validation, floors and persistence', () => {
  const codes = (c: CabinConfiguration) => validateConfiguration(c).issues.map((i) => i.code)

  it('accepts a valid L and flags gable roofs, partitions, extensions and out-of-footprint content', () => {
    expect(codes(cabin(L)).filter((x) => x.startsWith('footprint-'))).toEqual([])
    expect(codes({ ...cabin(L), roof: { ...cabin(L).roof, type: 'gable' } })).toContain('footprint-roof')
    expect(codes(syncActiveFloor({ ...cabin(L), partitions: [{ id: 'p', axis: 'x', positionM: 0, thicknessM: 0.1 }] }))).toContain('footprint-partitions')
    expect(codes(syncActiveFloor({ ...cabin(L), walls: [{ id: 'w', x0: 3.2, z0: -2.5, x1: 3.2, z1: -1, thicknessM: 0.1 }] }))).toContain('footprint-content')
    expect(codes(syncActiveFloor({ ...cabin(L), walls: [{ id: 'w', x0: -3, z0: -2, x1: -3, z1: 1, thicknessM: 0.1 }] }))).not.toContain('footprint-content')
    expect(codes(syncActiveFloor({ ...cabin(L), furniture: [{ id: 'f', kind: 'sofa', xM: 3, zM: -2.5, rotation: 0 }] }))).toContain('footprint-content')
  })

  it('flags an invalid spec for the floor size', () => {
    expect(codes(cabin({ ...L, notchXM: 7.5 }))).toContain('footprint-invalid')
  })

  it('flags openings that are not on a built wall', () => {
    const c = cabin(L, true)
    const bad = syncActiveFloor({ ...c, openings: [{ ...c.openings[0]!, id: 'x', wall: 'back', offsetM: 0.5, widthM: 1 }] })
    expect(validateConfiguration(bad).openingIssues['x']?.map((i) => i.code)).toContain('opening-footprint')
    const good = syncActiveFloor({ ...c, openings: [{ ...c.openings[0]!, id: 'x', wall: 'back', offsetM: 5, widthM: 1, kind: 'window', sillHeightM: 0.9, heightM: 1.1 }] })
    expect(validateConfiguration(good).openingIssues['x']?.map((i) => i.code) ?? []).not.toContain('opening-footprint')
  })

  it('requires the same footprint on every floor, copies it to new floors, and round-trips through the schema', () => {
    let c = cabin(L)
    c = addFloor(c)
    expect(c.footprint).toEqual(L)
    expect(validateConfiguration(c).issues.some((i) => i.code === 'building-footprint')).toBe(false)
    const b = levelsOf(c)
    const mismatched = { ...c, building: { ...b, floors: b.floors.map((f, i) => (i === 0 ? { ...f, footprint: undefined } : f)) } }
    expect(validateConfiguration(mismatched).issues.some((i) => i.code === 'building-footprint')).toBe(true)
    const parsed = parseCabinConfig(JSON.parse(JSON.stringify(c)))
    expect(parsed.ok).toBe(true)
    const raw = JSON.parse(JSON.stringify(c))
    raw.building.floors[0].footprint.notchXM = 20
    expect(parseCabinConfig(raw).ok).toBe(false)
  })

  it('leaves rectangular cabins untouched', () => {
    const c = cabin()
    expect(codes(c).filter((x) => x.startsWith('footprint-') || x === 'opening-footprint')).toEqual([])
    expect(calculateQuantities(c).floorAreaM2).toBeCloseTo(48)
  })
})
