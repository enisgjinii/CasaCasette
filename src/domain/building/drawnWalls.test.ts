import { describe, expect, it } from 'vitest'
import { createDefaultConfig } from '@/data/defaults'
import { parseCabinConfig } from '@/domain/cabin/schema'
import { calculateQuantities } from '@/domain/geometry/quantities'
import { addFloor, levelsOf, projectFloor, syncActiveFloor } from './levels'
import { asFloor, createWall, findOpeningOffset, resizeWall, snapPoint, translateWall, wallErrors, wallLength, wallSections, WALL_MIN_LENGTH_M } from './drawnWalls'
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

describe('openings in drawn walls', () => {
  const wallWith = (openings: DrawnWall['openings']): DrawnWall => ({ ...wall('a', -2, 0, 2, 0), openings })
  const door = { id: 'd', kind: 'door' as const, offsetM: 1, widthM: 0.85, heightM: 2.05, sillM: 0 }
  const win = { id: 'w', kind: 'window' as const, offsetM: 3, widthM: 1, heightM: 1.1, sillM: 0.9 }

  it('validates range, ceiling, doors at floor level and spacing', () => {
    const c = base()
    const f = asFloor(c)
    expect(wallErrors(c, f, wallWith([door, win]))).toEqual([])
    expect(wallErrors(c, f, wallWith([{ ...door, offsetM: 0.2 }]))).toContain('opening')
    expect(wallErrors(c, f, wallWith([{ ...win, sillM: 2 }]))).toContain('opening')
    expect(wallErrors(c, f, wallWith([{ ...door, sillM: 0.3 }]))).toContain('opening')
    expect(wallErrors(c, f, wallWith([door, { ...win, offsetM: 1.5 }]))).toContain('opening')
  })

  it('cuts sections around openings, with glass for windows and a lintel above doors', () => {
    const sections = wallSections(wallWith([door, win]), 2.4)
    expect(sections.some((s) => s.glass)).toBe(true)
    expect(sections.filter((s) => s.bottom === 0 && s.top === 2.4)).toHaveLength(3)
    expect(sections.some((s) => s.bottom === 2.05 && s.top === 2.4)).toBe(true)
    expect(sections.some((s) => s.bottom === 0 && s.top === 0.9)).toBe(true)
  })

  it('lets the walker through doorways but not windows, and subtracts openings from quantity', () => {
    const c = withWalls(base(), [{ ...wall('a', 0, -1.8, 0, 1.8), openings: [{ ...door, offsetM: 1.8 }, { ...win, offsetM: 3.2 }] }])
    const id = levelsOf(c).activeFloorId
    const origin = -1.8
    expect(isWalkable(c, id, 0, origin + 1.8)).toBe(true)
    expect(isWalkable(c, id, 0, origin + 3.2)).toBe(false)
    expect(isWalkable(c, id, 0, origin + 0.5)).toBe(false)
    const full = calculateQuantities(withWalls(base(), [wall('a', 0, -1.8, 0, 1.8)])).partitionVolumeM3!
    expect(calculateQuantities(c).partitionVolumeM3!).toBeCloseTo(full - (0.85 * 2.05 + 1 * 1.1) * 0.1)
  })

  it('findOpeningOffset avoids existing openings and reports a full wall', () => {
    const w = wallWith([{ ...door, offsetM: 2 }])
    const off = findOpeningOffset(w, 'window', 2.4)!
    expect(wallErrors(base(), asFloor(base()), { ...w, openings: [...w.openings!, { ...win, offsetM: off }] })).toEqual([])
    const tiny = { ...wall('t', 0, 0, 0.9, 0), openings: [] }
    expect(findOpeningOffset(tiny, 'door', 2.4)).toBeNull()
  })

  it('clones opening ids with a duplicated floor and validates on import', () => {
    const c = withWalls(base(), [wallWith([door])])
    const copy = addFloor(c, true)
    expect(copy.walls![0]!.openings![0]!.id).not.toBe('d')
    const raw = JSON.parse(JSON.stringify(c))
    raw.building.floors[0].walls[0].openings[0].offsetM = 0.05
    expect(parseCabinConfig(raw).ok).toBe(false)
  })
})
