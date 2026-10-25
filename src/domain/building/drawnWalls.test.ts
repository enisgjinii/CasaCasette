import { describe, expect, it } from 'vitest'
import { createDefaultConfig } from '@/data/defaults'
import { parseCabinConfig } from '@/domain/cabin/schema'
import { calculateQuantities } from '@/domain/geometry/quantities'
import { addFloor, levelsOf, projectFloor, syncActiveFloor } from './levels'
import { asFloor, createWall, resizeWall, snapPoint, translateWall, wallErrors, wallLength, WALL_MIN_LENGTH_M } from './drawnWalls'
import { isWalkable } from './walkthrough'
import type { CabinConfiguration, DrawnWall } from '@/domain/cabin/types'

const base = () => projectFloor(createDefaultConfig())
const withWalls = (c: CabinConfiguration, walls: DrawnWall[]) => syncActiveFloor({ ...c, walls })
const wall = (id: string, x0: number, z0: number, x1: number, z1: number): DrawnWall => ({ id, x0, z0, x1, z1, thicknessM: 0.1 })

describe('wall snapping', () => {
  it('locks to the dominant axis relative to the start point (orthogonal snapping)', () => {
    const c = base()
    const s = snapPoint(asFloor(c), { x: 1.43, z: 0.31 }, { from: { x: -1, z: 0 } })
    expect(s.z).toBe(0)
    expect(Math.abs(s.x - 1.4)).toBeLessThan(0.051)
    const v = snapPoint(asFloor(c), { x: -0.8, z: 1.2 }, { from: { x: -1, z: 0 } })
    expect(v.x).toBe(-1)
  })

  it('snaps to existing endpoints, reports alignment guides and clamps to the interior', () => {
    const c = withWalls(base(), [wall('a', -1, -1, 1, -1)])
    const end = snapPoint(asFloor(c), { x: 1.1, z: -0.9 })
    expect(end).toMatchObject({ x: 1, z: -1, kind: 'endpoint' })
    const guide = snapPoint(asFloor(c), { x: 1.02, z: 0.52 })
    expect(guide.kind).toBe('alignment')
    expect(guide.guideX).toBe(1)
    const out = snapPoint(asFloor(c), { x: 50, z: 50 })
    expect(Math.abs(out.x)).toBeLessThan(c.dimensions.widthM / 2)
  })

  it('falls back to the grid', () => {
    const s = snapPoint(asFloor(base()), { x: 0.52, z: 0.74 }, { tolerance: 0.01 })
    expect(s).toMatchObject({ x: 0.5, z: 0.7, kind: 'grid' })
  })
})

describe('wall validation and editing', () => {
  it('accepts a valid wall and rejects short, diagonal, out-of-bounds and overlapping ones', () => {
    const c = withWalls(base(), [wall('a', -1, 0, 1, 0)])
    const f = asFloor(c)
    expect('wall' in createWall(f, c, { x: 0, z: 1 }, { x: 0, z: -1 })).toBe(true)
    const short = createWall(f, c, { x: 0, z: 1 }, { x: 0, z: 1 + WALL_MIN_LENGTH_M / 2 })
    expect('errors' in short && short.errors).toContain('length')
    const diag = createWall(f, c, { x: 0, z: 1 }, { x: 1, z: 1.5 })
    expect('errors' in diag && diag.errors).toContain('diagonal')
    const out = createWall(f, c, { x: 0, z: 0 }, { x: 9, z: 0 })
    expect('errors' in out && out.errors).toContain('bounds')
    const overlap = createWall(f, c, { x: 0, z: 0 }, { x: 1.8, z: 0 })
    expect('errors' in overlap && overlap.errors).toContain('overlap')
  })

  it('resizes by length and moves, refusing invalid results', () => {
    const c = withWalls(base(), [wall('a', -1, 0, 1, 0)])
    const w = c.walls![0]!
    expect(wallLength(resizeWall(asFloor(c), c, w, 3)!)).toBeCloseTo(3)
    expect(resizeWall(asFloor(c), c, w, 40)).toBeNull()
    expect(translateWall(asFloor(c), c, w, 0, 0.5)!.z0).toBeCloseTo(0.5)
    expect(translateWall(asFloor(c), c, w, 0, 30)).toBeNull()
  })

  it('a drawn wall blocks the walkthrough, adds partition quantity and survives schema and floor duplication', () => {
    const c = withWalls(base(), [wall('a', 0, -1.5, 0, 1.5)])
    const id = levelsOf(c).activeFloorId
    expect(isWalkable(c, id, 0, 0)).toBe(false)
    expect(calculateQuantities(c).partitionVolumeM3).toBeCloseTo(3 * 0.1 * c.dimensions.wallHeightM)
    expect(parseCabinConfig(JSON.parse(JSON.stringify(c))).ok).toBe(true)
    const copy = addFloor(c, true)
    expect(copy.walls).toHaveLength(1)
    expect(copy.walls![0]!.id).not.toBe('a')
    expect(wallErrors(c, asFloor(c), c.walls![0]!)).toEqual([])
  })

  it('rejects invalid drawn walls on import', () => {
    const raw = JSON.parse(JSON.stringify(withWalls(base(), [wall('a', 0, -1, 0, 1)])))
    raw.building.floors[0].walls[0].x1 = 0.7
    expect(parseCabinConfig(raw).ok).toBe(false)
  })
})
