import { describe, expect, it } from 'vitest'
import { createDefaultConfig } from '@/data/defaults'
import type { Staircase } from '@/domain/cabin/types'
import { parseCabinConfig } from '@/domain/cabin/schema'
import { calculateQuantities } from '@/domain/geometry/quantities'
import { calculateEstimate } from '@/domain/pricing/calculate'
import { DEMO_PRICING } from '@/domain/pricing/demo-pricing'
import { validateConfiguration } from '@/domain/validation/validate'
import { addFloor, floorPlacements, levelsOf, projectFloor, switchFloor, syncActiveFloor } from './levels'
import { cutSlab, overlaps, rectArea, stairGeometry } from './stairs'
import { detectRooms, roomArea } from './rooms'
import { floorPlanSvg } from './planExport'

const building = () => addFloor(projectFloor({ ...createDefaultConfig(), dimensions: { widthM: 8, depthM: 7, wallHeightM: 2.4 } }))
const makeStair = (type: Staircase['type'] = 'u'): Staircase => ({ id: 'stair', fromFloorId: 'ground', toFloorId: 'upper', type, xM: -2, zM: -2, rotation: 0, widthM: 0.9, treadM: 0.26, steps: 16, landingM: 0.9, railing: true, material: 'wood' })
function fixture(type: Staircase['type'] = 'u') {
  const c = building()
  const floors = levelsOf(c).floors
  const stair = { ...makeStair(type), fromFloorId: floors[0]!.id, toFloorId: floors[1]!.id }
  return { c: { ...c, building: { ...levelsOf(c), stairs: [stair] } }, stair }
}

describe('parametric connected stairs', () => {
  it.each(['straight', 'l', 'u'] as const)('%s steps reach the actual upper floor and include landings where needed', (type) => {
    const { c, stair } = fixture(type)
    const g = stairGeometry(c, stair)
    expect(g.errors).toEqual([])
    expect(g.riseM).toBeCloseTo(2.6)
    expect(g.riserM * stair.steps).toBeCloseTo(g.riseM)
    expect(g.boxes.at(-1)!.y1).toBeCloseTo(floorPlacements(c)[1]!.elevationM)
    expect(g.boxes.filter((b) => b.landing)).toHaveLength(type === 'straight' ? 0 : 1)
    for (const b of g.boxes) expect(rectArea(b)).toBeGreaterThan(0)
    expect(g.warnings).toContain('engineering')
  })

  it('updates every tread when a lower floor height changes', () => {
    const { c, stair } = fixture()
    const ground = switchFloor(c, stair.fromFloorId)
    const taller = syncActiveFloor({ ...ground, dimensions: { ...ground.dimensions, wallHeightM: 3 } })
    expect(stairGeometry(taller, stair).riseM).toBeCloseTo(3.2)
    expect(stairGeometry(taller, stair).boxes.at(-1)?.y1).toBeCloseTo(3.2)
  })

  it.each([0, 90, 180, 270] as const)('rotates the shared slab envelope by %i degrees without changing area', (rotation) => {
    const { c, stair } = fixture()
    const original = stairGeometry(c, { ...stair, xM: 0, zM: 0 })
    const rotated = stairGeometry(c, { ...stair, xM: 0, zM: 0, rotation })
    expect(rectArea(rotated.opening)).toBeCloseTo(rectArea(original.opening))
    for (const b of rotated.boxes) expect(overlaps(rotated.opening, b)).toBe(true)
  })

  it('detects disconnected, out-of-bounds and partition-colliding stairs', () => {
    const { c, stair } = fixture()
    expect(stairGeometry(c, { ...stair, toFloorId: 'missing' }).errors).toContain('connection')
    expect(stairGeometry(c, { ...stair, xM: 99 }).errors).toContain('bounds')
    const collision = structuredClone(c)
    collision.building.floors[0]!.partitions = [{ id: 'partition', axis: 'x', positionM: -1.5, thicknessM: 0.1 }]
    expect(stairGeometry(collision, stair).errors).toContain('collision')
    expect(validateConfiguration(collision).valid).toBe(false)
  })

  it('rejects invalid stair connection and dimensions at import', () => {
    const { c } = fixture()
    const invalid = structuredClone(c)
    invalid.building.stairs[0]!.toFloorId = 'missing'
    expect(parseCabinConfig(invalid).ok).toBe(false)
    invalid.building.stairs[0]!.toFloorId = c.building.stairs[0]!.toFloorId
    invalid.building.stairs[0]!.steps = 0
    expect(parseCabinConfig(invalid).ok).toBe(false)
  })

  it('subtracts real slab geometry and decking price for the stairwell', () => {
    const { c, stair } = fixture()
    const hole = stairGeometry(c, stair).opening
    const slab = { x0: -4, x1: 4, z0: -3.5, z1: 3.5 }
    const pieces = cutSlab(slab, [hole])
    expect(pieces.every((p) => !overlaps(p, hole))).toBe(true)
    expect(pieces.reduce((s, p) => s + rectArea(p), 0) + rectArea(hole)).toBeCloseTo(56)
    const q = calculateQuantities(c)
    expect(q.intermediateSlabVolumeM3).toBeCloseTo((56 - rectArea(hole)) * 0.2)
    const price = calculateEstimate(c, DEMO_PRICING)
    const floorLines = price.lines.filter((l) => l.id.endsWith('floor:area'))
    expect(floorLines.reduce((sum, l) => sum + l.quantity, 0)).toBeCloseTo(112 - rectArea(hole))
    expect(price.lines.find((l) => l.id.endsWith('floor:stair-timber'))?.costCents).toBeGreaterThan(0)
  })

  it('handles overlapping cutouts without double-subtracting their union', () => {
    const pieces = cutSlab({ x0: 0, x1: 5, z0: 0, z1: 5 }, [{ x0: 1, x1: 3, z0: 1, z1: 3 }, { x0: 2, x1: 4, z0: 2, z1: 4 }])
    expect(pieces.reduce((s, p) => s + rectArea(p), 0)).toBeCloseTo(18)
    for (const [i, p] of pieces.entries()) for (const other of pieces.slice(i + 1)) expect(overlaps(p, other)).toBe(false)
  })
})

describe('exact supported room decomposition and exports', () => {
  it('detects four rooms with correct clear area and preserves edited names', () => {
    const floor = levelsOf(building()).floors[0]!
    floor.partitions = [{ id: 'vertical', axis: 'x', positionM: 0, thicknessM: 0.1 }, { id: 'horizontal', axis: 'z', positionM: 0, thicknessM: 0.1 }]
    const rooms = detectRooms(floor)
    expect(rooms).toHaveLength(4)
    expect(rooms.reduce((s, r) => s + roomArea(r), 0)).toBeCloseTo((8 - 0.09 - 0.1) * (7 - 0.09 - 0.1))
    floor.rooms = rooms.map((r, i) => ({ ...r, name: `Room ${i}` }))
    expect(detectRooms(floor).map((r) => r.name)).toEqual(['Room 0', 'Room 1', 'Room 2', 'Room 3'])
  })

  it('deducts partition crossings and doorway volumes once', () => {
    const c = createDefaultConfig()
    c.partitions = [{ id: 'x', axis: 'x', positionM: 0, thicknessM: 0.1 }, { id: 'z', axis: 'z', positionM: 0, thicknessM: 0.1, door: { id: 'door', positionM: 1, widthM: 0.85, heightM: 2.05 } }]
    expect(calculateQuantities(c).partitionVolumeM3).toBeCloseTo(((4 - 0.09) * 0.1 + (5 - 0.09) * 0.1 - 0.01) * 2.4 - 0.85 * 2.05 * 0.1)
  })

  it('escapes imported room/project labels in standalone plan drawings', () => {
    const c = building()
    const floor = levelsOf(c).floors[0]!
    floor.rooms = [{ id: 'r', name: '<script>alert(1)</script>', material: 'wood', x0: -1, x1: 1, z0: -1, z1: 1 }]
    const svg = floorPlanSvg(c, floor, '<unsafe>', 'Concept only')
    expect(svg).not.toContain('<script>')
    expect(svg).toContain('&lt;script&gt;')
    expect(svg).toContain('&lt;unsafe&gt;')
    expect(svg).toContain('800 cm')
    expect(svg).toContain('Concept only')
  })
})
