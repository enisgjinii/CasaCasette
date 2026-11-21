import { describe, expect, it } from 'vitest'
import { buildCornerGeometry } from '@/components/viewer/buildGeometry'
import { WALL_THICKNESSES_MM } from '@/domain/cabin/types'
import { cabinConfigSchema, parseCabinConfig } from '@/domain/cabin/schema'
import { calculateEstimate } from '@/domain/pricing/calculate'
import { DEMO_PRICING } from '@/domain/pricing/demo-pricing'
import { createDefaultConfig } from '@/data/defaults'
import { makeConfig } from '@/tests/helpers'
import {
  CORNER_IDS,
  COURSE_HEIGHT_M,
  cornerLogEnds,
  cornerPlanRects,
  cornerProjectionM,
  exteriorFootprint,
  type LogEnd,
} from './corners'
import { wallThicknessM } from './walls'

const protruding = (over: Parameters<typeof makeConfig>[0] = {}) => makeConfig({ cornerJoint: 'protruding', ...over })
const near = (a: number, b: number) => expect(a).toBeCloseTo(b, 9)

describe('corner joints', () => {
  it('uses protruding log ends for new cabins', () => {
    expect(createDefaultConfig().cornerJoint).toBe('protruding')
  })

  it('flush corners add nothing and keep the nominal footprint', () => {
    const cfg = makeConfig()
    expect(cfg.cornerJoint).toBe('flush')
    expect(cornerProjectionM(cfg)).toBe(0)
    expect(cornerLogEnds(cfg)).toEqual([])
    const f = exteriorFootprint(cfg)
    near(f.maxX - f.minX, cfg.dimensions.widthM)
    near(f.maxZ - f.minZ, cfg.dimensions.depthM)
  })

  it.each(WALL_THICKNESSES_MM)('projection follows the %i mm wall system', (mm) => {
    const cfg = protruding({ wallThicknessMm: mm })
    near(cornerProjectionM(cfg), mm / 1000 * 1.85)
    const ends = cornerLogEnds(cfg)
    for (const e of ends) {
      const t = wallThicknessM(cfg)
      const projection = t * ([1.85, 1.6, 1.35][23 - e.course] ?? 1.1)
      if (e.axis === 'x') {
        near(e.x1 - e.x0, projection) // projection
        near(e.z1 - e.z0, t) // log thickness
      } else {
        near(e.x1 - e.x0, t)
        near(e.z1 - e.z0, projection)
      }
      expect(e.y1 - e.y0).toBeLessThanOrEqual(COURSE_HEIGHT_M + 1e-9)
    }
  })

  it('projects in both directions on every course', () => {
    const cfg = protruding()
    const { widthM: W, depthM: D } = cfg.dimensions
    const t = wallThicknessM(cfg)
    for (const e of cornerLogEnds(cfg)) {
      expect(cornerLogEnds(cfg).some((other) => other.corner === e.corner && other.course === e.course && other.axis !== e.axis)).toBe(true)
      const projection = t * ([1.85, 1.6, 1.35][23 - e.course] ?? 1.1)
      if (e.axis === 'x') {
        // beyond the side wall's outer face, inside the front/back wall's thickness band
        expect(Math.max(Math.abs(e.x0), Math.abs(e.x1))).toBeCloseTo(W / 2 + projection, 9)
        expect(Math.min(Math.abs(e.x0), Math.abs(e.x1))).toBeCloseTo(W / 2, 9)
        expect(Math.max(Math.abs(e.z0), Math.abs(e.z1))).toBeCloseTo(D / 2, 9)
        expect(Math.min(Math.abs(e.z0), Math.abs(e.z1))).toBeCloseTo(D / 2 - t, 9)
      } else {
        expect(Math.max(Math.abs(e.z0), Math.abs(e.z1))).toBeCloseTo(D / 2 + projection, 9)
        expect(Math.min(Math.abs(e.z0), Math.abs(e.z1))).toBeCloseTo(D / 2, 9)
        expect(Math.max(Math.abs(e.x0), Math.abs(e.x1))).toBeCloseTo(W / 2, 9)
        expect(Math.min(Math.abs(e.x0), Math.abs(e.x1))).toBeCloseTo(W / 2 - t, 9)
      }
    }
  })

  it('is mirror-symmetric across all four corners (gable roof)', () => {
    const ends = cornerLogEnds(protruding())
    const key = (e: LogEnd, mx: number, mz: number) =>
      [e.course, e.axis, ...[e.x0 * mx, e.x1 * mx].sort((a, b) => a - b), ...[e.z0 * mz, e.z1 * mz].sort((a, b) => a - b), e.y0, e.y1].map((v) => (typeof v === 'number' ? v.toFixed(6) : v)).join('|')
    const perCorner = Object.fromEntries(CORNER_IDS.map((c) => [c, ends.filter((e) => e.corner === c)]))
    const sign = { 'back-left': [-1, -1], 'back-right': [1, -1], 'front-left': [-1, 1], 'front-right': [1, 1] } as const
    const reference = new Set(perCorner['front-right']!.map((e) => key(e, 1, 1)))
    expect(reference.size).toBeGreaterThan(10)
    for (const c of CORNER_IDS) {
      const [mx, mz] = sign[c]
      expect(new Set(perCorner[c]!.map((e) => key(e, mx, mz)))).toEqual(reference)
    }
  })

  it('never overlaps the wall solids (it only touches them) and rests on the floor', () => {
    const cfg = protruding({ dimensions: { widthM: 5, depthM: 4, wallHeightM: 2.4 } })
    const { widthM: W, depthM: D } = cfg.dimensions
    const t = wallThicknessM(cfg)
    const walls = [
      { x0: -W / 2, x1: W / 2, z0: D / 2 - t, z1: D / 2 }, // front (full length)
      { x0: -W / 2, x1: W / 2, z0: -D / 2, z1: -D / 2 + t }, // back
      { x0: -W / 2, x1: -W / 2 + t, z0: -D / 2 + t, z1: D / 2 - t }, // left
      { x0: W / 2 - t, x1: W / 2, z0: -D / 2 + t, z1: D / 2 - t }, // right
    ]
    const eps = 1e-9
    for (const e of cornerLogEnds(cfg))
      for (const w of walls) {
        const overlapX = Math.min(e.x1, w.x1) - Math.max(e.x0, w.x0)
        const overlapZ = Math.min(e.z1, w.z1) - Math.max(e.z0, w.z0)
        expect(overlapX > eps && overlapZ > eps, `${e.corner} course ${e.course}`).toBe(false)
      }
    expect(Math.min(...cornerLogEnds(cfg).map((e) => e.y0))).toBe(0)
  })

  it('top course follows the roof height at each corner (mono-pitch corners differ)', () => {
    const cfg = protruding({ roof: { type: 'mono', highSide: 'right' } })
    const top = (c: string) => Math.max(...cornerLogEnds(cfg).filter((e) => e.corner === c).map((e) => e.y1))
    expect(top('front-right')).toBeGreaterThan(top('front-left') + 0.3)
    near(top('front-left'), cfg.dimensions.wallHeightM)
  })

  it('3D geometry and 2D plan share one footprint', () => {
    const cfg = protruding()
    const ends = cornerLogEnds(cfg)
    const geometry = buildCornerGeometry(ends, wallThicknessM(cfg))
    const box = geometry.boundingBox!
    const f = exteriorFootprint(cfg)
    expect(box.min.x).toBeCloseTo(f.minX, 5)
    expect(box.max.x).toBeCloseTo(f.maxX, 5)
    expect(box.min.z).toBeCloseTo(f.minZ, 5)
    expect(box.max.z).toBeCloseTo(f.maxZ, 5)
    expect(box.min.y).toBeCloseTo(0, 6)
    // two groups: long faces + end grain
    expect(geometry.groups.length).toBe(2)

    const rects = cornerPlanRects(ends)
    expect(rects).toHaveLength(8) // two per corner: the cross-shaped silhouette
    for (const r of rects) {
      const members = ends.filter((e) => e.corner === r.corner && e.axis === r.axis)
      const highest = members.find((e) => e.course === r.topCourse)!
      expect([highest.x0, highest.x1, highest.z0, highest.z1]).toEqual([r.x0, r.x1, r.z0, r.z1])
    }
    // plan rects cover exactly the same extreme points as the 3D mesh
    expect(Math.max(...rects.map((r) => r.x1))).toBeCloseTo(box.max.x, 5)
    expect(Math.min(...rects.map((r) => r.z0))).toBeCloseTo(box.min.z, 5)
  })

  it('does not change quantities or price, and old saved projects stay flush', () => {
    const flush = makeConfig()
    const prot = protruding()
    expect(calculateEstimate(prot, DEMO_PRICING).totalCents).toBe(calculateEstimate(flush, DEMO_PRICING).totalCents)

    const { cornerJoint: _omitted, ...legacy } = JSON.parse(JSON.stringify(flush)) as Record<string, unknown>
    void _omitted
    const parsed = parseCabinConfig(legacy)
    expect(parsed.ok && parsed.value.cornerJoint).toBe('flush')
    expect(cabinConfigSchema.safeParse({ ...legacy, cornerJoint: 'protruding' }).success).toBe(true)
    expect(cabinConfigSchema.safeParse({ ...legacy, cornerJoint: 'dovetail' }).success).toBe(false)
  })
})
