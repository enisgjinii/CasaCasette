import { describe, expect, it } from 'vitest'
import { makeConfig, win, door } from '@/tests/helpers'
import { WALL_IDS, WALL_THICKNESSES_MM } from '@/domain/cabin/types'
import { buildWallModel } from './wallModel'
import { buildWallGeometry } from '@/components/viewer/buildGeometry'
import { timberCourseSpan, timberJointParameters, timberLapRange } from './timberJoints'
import { polygonArea, wallFrame, wallLength } from './walls'

const cfg = () => makeConfig({ cornerJoint: 'protruding', openings: [] })
describe('integrated timber joints', () => {
  it.each(WALL_THICKNESSES_MM)('partitions each corner without overlapping solids at %i mm', (mm) => {
    const c = { ...cfg(), wallThicknessMm: mm }
    const t = mm / 1000
    for (let course = 0; course < 24; course++) {
      for (const wall of WALL_IDS) {
        const [a, b] = timberCourseSpan(c, wall, course)
        expect(a).toBeCloseTo(-t * ([1.85, 1.6, 1.35][23 - course] ?? 1.1))
        expect(b).toBeCloseTo(wallLength(c, wall) - a)
      }
      const front = timberLapRange('front', course, 0.1)
      const side = timberLapRange('left', course, 0.1)
      expect(Math.min(front[1], side[1]) - Math.max(front[0], side[0])).toBe(0)
      expect(front[1] - front[0] + side[1] - side[0]).toBeCloseTo(0.1)
    }
  })
  it('steps each end independently under a sloped roof', () => {
    const c = makeConfig({ cornerJoint: 'protruding', roof: { type: 'mono', highSide: 'right' } })
    const length = wallLength(c, 'front')
    const spans = [22, 23, 24].map((course) => timberCourseSpan(c, 'front', course))
    expect(spans[1]![0]).toBeLessThan(spans[0]![0])
    expect(Math.abs(spans[2]![0])).toBe(0)
    for (const [, end] of spans) expect(end - length).toBeCloseTo(0.045 * 1.1)
  })
  it.each(['gable', 'mono'] as const)('clips bottom, middle and roof courses, preserving opening holes (%s)', (type) => {
    for (const height of [2.13, 2.4, 3.07]) {
      const c = makeConfig({ cornerJoint: 'protruding', dimensions: { widthM: 3, depthM: 2, wallHeightM: height },
        roof: { type, highSide: 'right' }, openings: [door('d', 'front', 0.15), win('w', 'right', 0.18, { widthM: 0.65 })] })
      for (const wall of WALL_IDS) {
        const m = buildWallModel(c, wall)
        expect(m.timber).toBeDefined()
        for (const piece of m.pieces) {
          const ys = piece.polygon.map((p) => p[1])
          expect(Math.max(...ys) - Math.min(...ys)).toBeLessThanOrEqual(0.100001)
          expect(Math.min(...ys)).toBeGreaterThanOrEqual(0)
          expect(polygonArea(piece.polygon)).toBeGreaterThan(0)
          for (const hole of m.holes) {
            const cx = piece.polygon.reduce((sum, p) => sum + p[0], 0) / piece.polygon.length
            const cy = ys.reduce((sum, v) => sum + v, 0) / ys.length
            expect(cx > hole.u0 + 1e-8 && cx < hole.u1 - 1e-8 && cy > hole.v0 + 1e-8 && cy < hole.v1 - 1e-8).toBe(false)
          }
        }
        const g = buildWallGeometry(m)
        expect(Array.from(g.attributes.position!.array).every(Number.isFinite)).toBe(true)
        expect(g.groups).toHaveLength(2)
        g.dispose()
      }
    }
  })
  it('fills each corner exactly once at bottom, middle and upper courses', () => {
    const c = cfg()
    const t = timberJointParameters(c).plankThickness
    const models = WALL_IDS.map((wall) => ({ wall, model: buildWallModel(c, wall), frame: wallFrame(wall, 5, 4) }))
    const inside = (poly: [number, number][], u: number, y: number) => {
      let hit = false
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const a = poly[i]!, b = poly[j]!
        if ((a[1] > y) !== (b[1] > y) && u < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) hit = !hit
      }
      return hit
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      for (const course of [0, 1, 10, 11, 22, 23]) {
        for (const kx of [0.2, 0.7]) for (const kz of [0.3, 0.8]) {
          const x = sx * (2.5 - kx * t), z = sz * (2 - kz * t), y = (course + 0.37) * 0.1
          let owners = 0
          for (const { model, frame } of models) {
            const dx = x - frame.origin[0], dz = z - frame.origin[2]
            const u = dx * Math.cos(frame.rotationY) - dz * Math.sin(frame.rotationY)
            const n = dx * Math.sin(frame.rotationY) + dz * Math.cos(frame.rotationY)
            if (n < 0 && n > -t) owners += model.pieces.filter((p) => inside(p.polygon, u, y)).length
          }
          expect(owners).toBe(1)
        }
      }
    }
  })
  it('keeps finished timber faces visible from inside after clipping and beveling', () => {
    for (const wall of WALL_IDS) {
      const geometry = buildWallGeometry(buildWallModel(cfg(), wall), true)
      const group = geometry.groups.find((g) => g.materialIndex === 2)!
      const vertices = geometry.getAttribute('position')
      const indices = geometry.getIndex()!
      expect(group.count).toBeGreaterThan(0)
      for (let i = group.start; i < group.start + group.count; i += 3) {
        const a = indices.getX(i)
        const b = indices.getX(i + 1)
        const c = indices.getX(i + 2)
        const signedArea = (vertices.getX(b) - vertices.getX(a)) * (vertices.getY(c) - vertices.getY(a))
          - (vertices.getY(b) - vertices.getY(a)) * (vertices.getX(c) - vertices.getX(a))
        expect(signedArea).toBeLessThan(0)
      }
      geometry.dispose()
    }
  })

  it('keeps joint proportions derived from wall thickness', () => {
    const p = timberJointParameters(cfg())
    expect(p.cornerProjection).toBeGreaterThan(p.plankThickness)
    expect(p.cornerProjection).toBeLessThan(p.plankThickness * 1.2)
    expect(p.notchDepth).toBe(p.plankHeight / 2)
    expect(p.edgeBevelRadius).toBeLessThan(p.plankThickness * 0.05)
  })
})
