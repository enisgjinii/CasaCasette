import { describe, expect, it } from 'vitest'
import { offsetPolygon, fitFootprint, footprintErrors, notchLimits, offsetArea, polygonArea, polygonContains, polygonContainsRect, polygonEdges, polygonFromCutouts, polygonPerimeter, polygonRects, rectPolygon, resolveFootprint, type FootprintSpec } from './footprint'

const L: FootprintSpec = { shape: 'l', at: 'ne', notchXM: 3, notchZM: 2 }

describe('footprint polygons', () => {
  it('builds an L: area, perimeter, 6 vertices and 6 edges', () => {
    const f = resolveFootprint(L, 8, 6)!
    expect(f.polygon).toHaveLength(6)
    expect(f.areaM2).toBeCloseTo(8 * 6 - 3 * 2)
    expect(f.perimeterM).toBeCloseTo(2 * (8 + 6)) // notching a corner keeps the perimeter
    expect(f.edges).toHaveLength(6)
  })

  it('builds T (8 edges) and U (8 edges) with correct areas', () => {
    const t = resolveFootprint({ shape: 't', at: 'n', notchXM: 2, notchZM: 3 }, 8, 6)!
    expect(t.polygon).toHaveLength(8)
    expect(t.areaM2).toBeCloseTo(48 - 2 * 2 * 3)
    const u = resolveFootprint({ shape: 'u', at: 's', notchXM: 3, notchZM: 3 }, 8, 6)!
    expect(u.polygon).toHaveLength(8)
    expect(u.areaM2).toBeCloseTo(48 - 9)
    expect(u.perimeterM).toBeCloseTo(2 * (8 + 6) + 2 * 3)
  })

  it('is counter-clockwise on screen: outward normals point away from the interior and edges chain', () => {
    for (const spec of [L, { shape: 't', at: 'e', notchXM: 2, notchZM: 1.5 } as FootprintSpec, { shape: 'u', at: 'w', notchXM: 2, notchZM: 2 } as FootprintSpec]) {
      const f = resolveFootprint(spec, 8, 6)!
      for (const e of f.edges) {
        const mid = { x: (e.start.x + e.end.x) / 2, z: (e.start.z + e.end.z) / 2 }
        expect(polygonContains(f.polygon, mid.x - e.normal.x * 0.05, mid.z - e.normal.z * 0.05)).toBe(true)
        expect(polygonContains(f.polygon, mid.x + e.normal.x * 0.05, mid.z + e.normal.z * 0.05)).toBe(false)
      }
      f.edges.forEach((e, i) => expect(e.end).toEqual(f.edges[(i + 1) % f.edges.length]!.start))
    }
  })

  it('classifies convex and reflex corners: an L has exactly one reflex vertex, a rectangle none', () => {
    const f = resolveFootprint(L, 8, 6)!
    expect(f.edges.filter((e) => !e.startConvex)).toHaveLength(1)
    expect(polygonEdges(rectPolygon(8, 6)).every((e) => e.startConvex && e.endConvex)).toBe(true)
  })

  it('matches wall frames: the south edge of a rectangle runs west → east with outward normal +z', () => {
    const south = polygonEdges(rectPolygon(8, 6)).find((e) => e.normal.z === 1)!
    expect(south.dir).toEqual({ x: 1, z: 0 })
    expect(south.start).toEqual({ x: -4, z: 3 })
  })

  it('decomposes into rectangles that exactly tile the polygon', () => {
    for (const spec of [L, { shape: 'u', at: 'n', notchXM: 3, notchZM: 3 } as FootprintSpec]) {
      const f = resolveFootprint(spec, 8, 6)!
      expect(f.rects.reduce((s, r) => s + (r.x1 - r.x0) * (r.z1 - r.z0), 0)).toBeCloseTo(f.areaM2)
    }
    expect(resolveFootprint(L, 8, 6)!.rects).toHaveLength(2)
  })

  it('tests point and rectangle containment against the notch', () => {
    const f = resolveFootprint(L, 8, 6)!
    expect(polygonContains(f.polygon, 3, -2.5)).toBe(false)
    expect(polygonContains(f.polygon, -3, -2.5)).toBe(true)
    expect(polygonContainsRect(f.polygon, { x0: -3, x1: 0, z0: -2, z1: 2 })).toBe(true)
    expect(polygonContainsRect(f.polygon, { x0: 2, x1: 3.5, z0: -2.5, z1: 0 })).toBe(false)
  })

  it('offset area for roof overhang equals the exact grown polygon (rectilinear)', () => {
    const f = resolveFootprint(L, 8, 6)!
    const o = 0.4
    // Brute-force raster of the Minkowski sum with a square.
    const step = 0.02
    let n = 0
    for (let x = -5; x < 5; x += step) for (let z = -4; z < 4; z += step) {
      if (f.rects.some((r) => x > r.x0 - o && x < r.x1 + o && z > r.z0 - o && z < r.z1 + o)) n++
    }
    // A square-cornered offset (mitred) is what a roof overhang is; the Minkowski square matches it except at reflex corners.
    expect(Math.abs(n * step * step - offsetArea(f.polygon, o))).toBeLessThan(0.15)
  })

  it('validates and fits specs to the box', () => {
    expect(footprintErrors(L, 8, 6)).toEqual([])
    expect(footprintErrors({ ...L, notchXM: 7.5 }, 8, 6)).toEqual(['size'])
    expect(footprintErrors({ shape: 'l', at: 'n', notchXM: 2, notchZM: 2 }, 8, 6)).toEqual(['orientation'])
    expect(footprintErrors(L, 2, 6)).toEqual(['size'])
    expect(fitFootprint({ ...L, notchXM: 7.5 }, 8, 6)!.notchXM).toBeCloseTo(8 - 1.2)
    expect(fitFootprint(L, 1.5, 6)).toBeNull()
    expect(fitFootprint(L, 2, 6)!.notchXM).toBeCloseTo(0.8)
    expect(notchLimits('u', 'n', 3, 6)).toBeNull()
    expect(resolveFootprint({ ...L, notchXM: 99 }, 8, 6)).toBeNull()
  })

  it('rejects cutouts that split the box or leave holes', () => {
    expect(polygonFromCutouts(8, 6, [{ x0: -1, x1: 1, z0: -3, z1: 3 }])).toBeNull()
    expect(polygonFromCutouts(8, 6, [{ x0: -1, x1: 1, z0: -1, z1: 1 }])).toBeNull()
    expect(polygonArea(polygonFromCutouts(8, 6, [])!)).toBeCloseTo(48)
    expect(polygonPerimeter(polygonFromCutouts(8, 6, [])!)).toBeCloseTo(28)
    expect(polygonRects(rectPolygon(8, 6))).toHaveLength(1)
  })

  it('offsets polygons with mitred corners, matching the closed-form grown area', () => {
    const f = resolveFootprint(L, 8, 6)!
    expect(polygonArea(offsetPolygon(f.polygon, 0.4))).toBeCloseTo(offsetArea(f.polygon, 0.4))
    expect(polygonArea(offsetPolygon(f.polygon, -0.1))).toBeCloseTo(offsetArea(f.polygon, -0.1))
    expect(polygonArea(offsetPolygon(rectPolygon(8, 6), 0.4))).toBeCloseTo(8.8 * 6.8)
  })
})
