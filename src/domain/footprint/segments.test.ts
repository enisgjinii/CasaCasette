import { describe, expect, it } from 'vitest'
import { createDefaultConfig } from '@/data/defaults'
import { projectFloor } from '@/domain/building/levels'
import type { CabinConfiguration, Opening } from '@/domain/cabin/types'
import { buildWallModel } from '@/domain/geometry/wallModel'
import { wallToPlan, framePlan } from '@/domain/geometry/walls'
import type { FootprintSpec } from './footprint'
import { cabinFootprint, wallSegments } from './segments'

const L: FootprintSpec = { shape: 'l', at: 'ne', notchXM: 3, notchZM: 2 }
const base = (): CabinConfiguration => {
  const c = projectFloor(createDefaultConfig())
  return { ...c, dimensions: { ...c.dimensions, widthM: 8, depthM: 6 }, flatCeiling: true }
}
const withL = (c = base()): CabinConfiguration => ({ ...c, footprint: L })

describe('wall segments', () => {
  it('keeps the four classic walls for a rectangle', () => {
    const s = wallSegments(base())
    expect(s.map((x) => x.wall)).toEqual(['front', 'back', 'left', 'right'])
    expect(s.every((x) => x.uOffset === 0)).toBe(true)
  })

  it('makes one run per L edge, mapped to the bounding-box walls with correct u offsets', () => {
    const c = withL()
    const s = wallSegments(c)
    expect(s).toHaveLength(6)
    expect(cabinFootprint(c)!.edges).toHaveLength(6)
    // Edge frames agree with the classic wall frames: planar position of local u=0 on the south wall.
    const front = s.find((x) => x.wall === 'front')!
    expect(framePlan(front, 0, 0)).toEqual(wallToPlan(c, 'front', 0, 0))
    // North wall (back) is shortened by the notch: it covers x from -4 to 1 → u from 3 (east end at x=4 is u=0) to 8.
    const back = s.find((x) => x.wall === 'back')!
    expect(back.length).toBeCloseTo(5)
    expect(back.uOffset).toBeCloseTo(3)
    const right = s.find((x) => x.wall === 'right')!
    expect(right.length).toBeCloseTo(4)
    expect(s.filter((x) => x.wall === null)).toHaveLength(2)
  })

  it('trims wall spans at convex corners and extends one wall at the reflex corner (no overlaps, no gap)', () => {
    const c = withL()
    const t = c.wallThicknessMm / 1000
    const s = wallSegments(c)
    const spans = s.map((x) => ({ trimStart: x.span[0], extendEnd: x.span[1] - x.length }))
    expect(spans.filter((x) => x.extendEnd > 0)).toHaveLength(1)
    expect(spans.filter((x) => x.trimStart > 0)).toHaveLength(5)
    expect(spans.find((x) => x.extendEnd > 0)!.extendEnd).toBeCloseTo(t)
  })

  it('places an opening on the right run of a bounding-box wall and drops it where the notch is', () => {
    const win = (offsetM: number): Opening => ({ id: `o${offsetM}`, kind: 'window', variant: 'window-80x120', wall: 'back', offsetM, widthM: 1, heightM: 1.1, sillHeightM: 0.9 } as Opening)
    // Back wall u runs east→west: u in [0,3] is the notched (missing) part, u in [3,8] is built.
    const c = { ...withL(), openings: [win(1), win(5)] }
    const back = wallSegments(c).find((x) => x.wall === 'back')!
    const model = buildWallModel(c, 'back', back)
    expect(model.holes.map((h) => h.id)).toEqual(['o5'])
    expect(model.holes[0]!.u0).toBeCloseTo(2)
  })
})
