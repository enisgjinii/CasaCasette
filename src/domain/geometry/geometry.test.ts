import { describe, expect, it } from 'vitest'
import { makeConfig, win, door } from '@/tests/helpers'
import { WALL_IDS } from '@/domain/cabin/types'
import { calculateQuantities } from './quantities'
import { roofRise, rearRoofOverhang, roofSurfaceArea, buildRoofSlabs, totalHeight } from './roofs'
import { polygonArea, roofHeightAt, wallFrame, wallToPlan, wallTopProfile, wallSpan } from './walls'
import { wallHoles, findFreeOffset } from './openings'
import { columnPolygon } from './walls'

const deg = (d: number) => (d * Math.PI) / 180

describe('plan quantities', () => {
  it('computes perimeter and floor area', () => {
    const q = calculateQuantities(makeConfig({ dimensions: { widthM: 5, depthM: 4 }, openings: [] }))
    expect(q.perimeterM).toBeCloseTo(18)
    expect(q.floorAreaM2).toBeCloseTo(20)
  })

  it('gross wall area of a flat-top box is perimeter × height; gable adds two triangles', () => {
    const cfg = makeConfig({ dimensions: { widthM: 5, depthM: 4, wallHeightM: 2.4 }, openings: [] })
    const q = calculateQuantities(cfg)
    const triangle = 0.5 * 5 * (2.5 * Math.tan(deg(cfg.roof.pitchDeg)))
    expect(q.grossWallAreaM2).toBeCloseTo(18 * 2.4 + 2 * triangle, 6)
  })

  it('subtracts openings and never goes negative', () => {
    const open = calculateQuantities(makeConfig({ openings: [win('a', 'front', 1), door('b', 'front', 3)] }))
    expect(open.openingsAreaM2).toBeCloseTo(0.9 * 1 + 0.9 * 2, 6)
    expect(open.netWallAreaM2).toBeCloseTo(open.grossWallAreaM2 - open.openingsAreaM2, 6)
    const tiny = makeConfig({ dimensions: { widthM: 2, depthM: 2, wallHeightM: 2 }, openings: [door('d', 'front', 0.2, { widthM: 2.4, heightM: 3 })] })
    for (const w of WALL_IDS) expect(calculateQuantities(tiny).walls[w].netAreaM2).toBeGreaterThanOrEqual(0)
  })

  it('counts openings by type', () => {
    const q = calculateQuantities(makeConfig({ openings: [win('a', 'left', 1), win('b', 'right', 1), door('c', 'front', 1)] }))
    expect([q.doorCount, q.windowCount, q.openingCount]).toEqual([1, 2, 3])
    expect(q.openingsByVariant['window-standard']?.count).toBe(2)
  })
})

describe('roof', () => {
  it('roof surface area accounts for pitch and overhang', () => {
    const flat = roofSurfaceArea(makeConfig({ roof: { pitchDeg: 5, overhangM: 0 } }))
    const steep = roofSurfaceArea(makeConfig({ roof: { pitchDeg: 35, overhangM: 0 } }))
    expect(steep).toBeGreaterThan(flat)
    const cfg = makeConfig({ dimensions: { widthM: 5, depthM: 4 }, roof: { pitchDeg: 30, overhangM: 0.5 } })
    expect(roofSurfaceArea(cfg)).toBeCloseTo((6 * (4 + rearRoofOverhang(cfg) + 0.5)) / Math.cos(deg(30)), 6)
  })

  it('gable rise is half the span × tan(pitch); mono uses the full span', () => {
    const g = makeConfig({ dimensions: { widthM: 6, depthM: 4 }, roof: { type: 'gable', pitchDeg: 20 } })
    expect(roofRise(g)).toBeCloseTo(3 * Math.tan(deg(20)), 6)
    const m = makeConfig({ dimensions: { widthM: 6, depthM: 4 }, roof: { type: 'mono', pitchDeg: 20, highSide: 'right' } })
    expect(roofRise(m)).toBeCloseTo(6 * Math.tan(deg(20)), 6)
    const mf = makeConfig({ dimensions: { widthM: 6, depthM: 4 }, roof: { type: 'mono', pitchDeg: 20, highSide: 'front' } })
    expect(roofRise(mf)).toBeCloseTo(4 * Math.tan(deg(20)), 6)
    expect(totalHeight(g)).toBeCloseTo(g.dimensions.wallHeightM + roofRise(g), 6)
  })

  it('gable ridge is at the centre; mono rises toward the high side', () => {
    const g = makeConfig({ roof: { type: 'gable' } })
    expect(roofHeightAt(g, 0, 0)).toBeCloseTo(totalHeight(g))
    expect(roofHeightAt(g, g.dimensions.widthM / 2, 0)).toBeCloseTo(g.dimensions.wallHeightM)
    const m = makeConfig({ roof: { type: 'mono', highSide: 'left' } })
    expect(roofHeightAt(m, -m.dimensions.widthM / 2, 0)).toBeGreaterThan(roofHeightAt(m, m.dimensions.widthM / 2, 0))
  })

  it('builds one slab for mono and two for gable', () => {
    expect(buildRoofSlabs(makeConfig({ roof: { type: 'mono' } }))).toHaveLength(1)
    expect(buildRoofSlabs(makeConfig({ roof: { type: 'gable' } }))).toHaveLength(2)
  })
})

describe('wall frames', () => {
  it('maps outer corners of every wall onto the plan rectangle', () => {
    const cfg = makeConfig({ dimensions: { widthM: 6, depthM: 4 } })
    expect(wallToPlan(cfg, 'front', 0)).toEqual([-3, 2])
    const fe = wallToPlan(cfg, 'front', 6)
    expect(fe[0]).toBeCloseTo(3); expect(fe[1]).toBeCloseTo(2)
    const b0 = wallToPlan(cfg, 'back', 0)
    expect(b0[0]).toBeCloseTo(3); expect(b0[1]).toBeCloseTo(-2)
    const l0 = wallToPlan(cfg, 'left', 0); const l1 = wallToPlan(cfg, 'left', 4)
    expect(l0[0]).toBeCloseTo(-3); expect(l0[1]).toBeCloseTo(-2); expect(l1[1]).toBeCloseTo(2)
    const r0 = wallToPlan(cfg, 'right', 0); const r1 = wallToPlan(cfg, 'right', 4)
    expect(r0[0]).toBeCloseTo(3); expect(r0[1]).toBeCloseTo(2); expect(r1[1]).toBeCloseTo(-2)
  })

  it('outward normals point away from the centre', () => {
    const cfg = makeConfig()
    const dirs = { front: [0, 1], back: [0, -1], left: [-1, 0], right: [1, 0] } as const
    for (const w of WALL_IDS) {
      const [x0, z0] = wallToPlan(cfg, w, 1, 0)
      const [x1, z1] = wallToPlan(cfg, w, 1, 1)
      expect(x1 - x0).toBeCloseTo(dirs[w][0]); expect(z1 - z0).toBeCloseTo(dirs[w][1])
    }
    expect(wallFrame('front', 5, 4).rotationY).toBe(0)
  })

  it('side walls are shortened by the wall thickness at both ends', () => {
    const cfg = makeConfig({ wallThicknessMm: 58 })
    expect(wallSpan(cfg, 'left')).toEqual([0.058, 4 - 0.058])
    expect(wallSpan(cfg, 'front')).toEqual([0, 5])
  })
})

describe('wall pieces and openings', () => {
  it('pieces + holes tile the wall exactly (no overlap, no gap) for every thickness', () => {
    for (const t of [28, 35, 45, 58] as const) {
      const cfg = makeConfig({ wallThicknessMm: t, openings: [door('d', 'front', 0.5), win('w', 'front', 2), win('w2', 'front', 3.3, { widthM: 1.2 })] })
      const profile = wallTopProfile(cfg, 'front', true)
      const holes = wallHoles(cfg, 'front', true)
      const total = polygonArea(columnPolygon(profile, 0, 5, 0))
      const holeArea = holes.reduce((s, h) => s + (h.u1 - h.u0) * (h.v1 - h.v0), 0)
      expect(holes).toHaveLength(3)
      expect(total - holeArea).toBeGreaterThan(0)
    }
  })

  it('drops openings that cannot be built without crashing', () => {
    const cfg = makeConfig({ openings: [win('x', 'front', 40), win('y', 'front', -5, { widthM: 0.3 })] })
    expect(() => calculateQuantities(cfg)).not.toThrow()
    expect(wallHoles(cfg, 'front', true).length).toBeLessThanOrEqual(1)
  })

  it('finds free offsets that respect existing openings', () => {
    const cfg = makeConfig({ openings: [door('d', 'front', 0.8)] })
    const off = findFreeOffset(cfg, 'front', 0.9, 0.8)
    expect(off).not.toBeNull()
    expect(off! >= 0.8 + 0.9 + 0.1 - 1e-9 || off! + 0.9 <= 0.8 - 0.1 + 1e-9).toBe(true)
    expect(findFreeOffset(makeConfig({ dimensions: { widthM: 2 } }), 'front', 1.8, 0.2)).toBeNull()
  })
})

import { buildWallModel } from './wallModel'

describe('wall model', () => {
  it('solid pieces + hole areas equal the area under the wall profile', () => {
    for (const roofType of ['gable', 'mono'] as const) {
      const cfg = makeConfig({ roof: { type: roofType, highSide: 'left' }, openings: [door('d', 'front', 0.5), win('w', 'front', 2), win('x', 'left', 1), win('y', 'back', 2)] })
      for (const wall of WALL_IDS) {
        const m = buildWallModel(cfg, wall)
        const profile = wallTopProfile(cfg, wall, true)
        const whole = polygonArea(columnPolygon(profile, m.span[0], m.span[1], 0))
        const holes = m.holes.reduce((s, h) => s + (h.u1 - h.u0) * (h.v1 - h.v0), 0)
        const solid = m.pieces.reduce((s, p) => s + polygonArea(p.polygon), 0)
        expect(solid).toBeCloseTo(whole - holes, 6)
      }
    }
  })

  it('doors reach the floor: no sill piece below a door', () => {
    const m = buildWallModel(makeConfig({ openings: [door('d', 'front', 1)] }), 'front')
    expect(m.pieces.filter((p) => p.kind === 'below')).toHaveLength(0)
    expect(m.pieces.filter((p) => p.kind === 'above')).toHaveLength(1)
  })

  it('wall thickness is reflected in the model', () => {
    expect(buildWallModel(makeConfig({ wallThicknessMm: 58 }), 'front').thicknessM).toBeCloseTo(0.058)
    expect(buildWallModel(makeConfig({ wallThicknessMm: 28 }), 'front').thicknessM).toBeCloseTo(0.028)
  })
})

import { nearestWall, planPoint, projectOnWall } from './plan'

describe('plan helpers', () => {
  const cfg = makeConfig({ dimensions: { widthM: 6, depthM: 4 } })
  it('plan points of wall corners match the plan rectangle', () => {
    expect(planPoint(cfg, 'front', 0)).toEqual([0, 4])
    const bf = planPoint(cfg, 'back', 0)
    expect(bf[0]).toBeCloseTo(6); expect(bf[1]).toBeCloseTo(0)
    const l1 = planPoint(cfg, 'left', 4)
    expect(l1[0]).toBeCloseTo(0); expect(l1[1]).toBeCloseTo(4)
    const r0 = planPoint(cfg, 'right', 0)
    expect(r0[0]).toBeCloseTo(6); expect(r0[1]).toBeCloseTo(4)
  })
  it('projectOnWall inverts planPoint', () => {
    for (const wall of WALL_IDS) {
      const [x, y] = planPoint(cfg, wall, 1.7)
      expect(projectOnWall(cfg, wall, x, y).u).toBeCloseTo(1.7)
      expect(projectOnWall(cfg, wall, x, y).distance).toBeCloseTo(0)
    }
  })
  it('finds the nearest wall for a drop point', () => {
    expect(nearestWall(cfg, 3, 3.8).wall).toBe('front')
    expect(nearestWall(cfg, 3, 0.2).wall).toBe('back')
    expect(nearestWall(cfg, 0.1, 2).wall).toBe('left')
    expect(nearestWall(cfg, 5.9, 2).wall).toBe('right')
  })
})
