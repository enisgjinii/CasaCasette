import { describe, expect, it } from 'vitest'
import { createDefaultConfig } from '@/data/defaults'
import { deserializeCabinConfig, parseCabinConfig, serializeCabinConfig } from '@/domain/cabin/schema'
import { calculateQuantities } from '@/domain/geometry/quantities'
import { wallTopProfile } from '@/domain/geometry/walls'
import { totalHeight } from '@/domain/geometry/roofs'
import { calculateEstimate } from '@/domain/pricing/calculate'
import { DEMO_PRICING } from '@/domain/pricing/demo-pricing'
import { addFloor, floorConfig, floorPlacements, levelsOf, projectFloor, removeFloor, switchFloor, syncActiveFloor, updateFloor } from './levels'

const base = () => projectFloor(createDefaultConfig())

describe('building migration and floor ownership', () => {
  it.each([1, 2])('migrates schema %i without changing legacy data or IDs', (version) => {
    const legacy = createDefaultConfig()
    const result = parseCabinConfig({ ...legacy, schemaVersion: version })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const building = levelsOf(result.value)
    expect(building.floors).toHaveLength(1)
    expect(building.floors[0]?.openings).toEqual(legacy.openings)
    expect(result.value.dimensions).toEqual(legacy.dimensions)
    expect(parseCabinConfig({ ...legacy, schemaVersion: version })).toEqual(result)
  })

  it('adds two upper floors, enforcing the three-level cap', () => {
    const cfg = addFloor(addFloor(base()))
    expect(levelsOf(cfg).floors).toHaveLength(3)
    expect(addFloor(cfg)).toBe(cfg)
    expect(cfg.openings).toEqual([])
  })

  it('duplicates independent data and regenerates opening IDs', () => {
    const cfg = base()
    const copy = addFloor(cfg, true)
    const floors = levelsOf(copy).floors
    expect(copy.openings).toHaveLength(cfg.openings.length)
    expect(copy.openings[0]?.id).not.toBe(cfg.openings[0]?.id)
    expect(floors[0]?.dimensions).not.toBe(floors[1]?.dimensions)
    const changed = syncActiveFloor({ ...copy, dimensions: { ...copy.dimensions, widthM: 7 } })
    const ground = switchFloor(changed, floors[0]!.id)
    expect(ground.dimensions.widthM).toBe(5)
    expect(switchFloor(ground, floors[1]!.id).dimensions.widthM).toBe(7)
    expect(cfg.dimensions.widthM).toBe(5)
  })

  it('removes active/middle floors, retaining the others and one minimum level', () => {
    const cfg = addFloor(addFloor(base(), true), true)
    const floors = levelsOf(cfg).floors
    const result = removeFloor(cfg, floors[1]!.id)
    expect(levelsOf(result).floors.map((f) => f.id)).toEqual([floors[0]!.id, floors[2]!.id])
    expect(result.openings).toEqual(floors[2]!.openings)
    const single = removeFloor(result, floors[2]!.id)
    expect(removeFloor(single, floors[0]!.id)).toBe(single)
  })

  it('round trips every floor, active selection, finishes and visibility', () => {
    let cfg = addFloor(base(), true)
    cfg = updateFloor(cfg, levelsOf(cfg).activeFloorId, { name: 'Studio', visible: false, slabThicknessM: 0.3 })
    cfg = syncActiveFloor({ ...cfg, finishes: { ...cfg.finishes, woodTone: 'walnut' } })
    const result = deserializeCabinConfig(serializeCabinConfig(cfg))
    expect(result).toEqual({ ok: true, value: cfg })
  })

  it('does not leak optional attachments, walls or rooms between floors after JSON reload', () => {
    let config = base()
    const floorId = levelsOf(config).activeFloorId
    config = syncActiveFloor({ ...config, partitions: [{ id: 'partition', axis: 'x', positionM: 0, thicknessM: 0.1 }] })
    config = addFloor(config)
    const upperId = levelsOf(config).activeFloorId
    const result = deserializeCabinConfig(serializeCabinConfig(config))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const ground = switchFloor(result.value, floorId)
    expect(ground.partitions).toHaveLength(1)
    const upper = switchFloor(ground, upperId)
    expect(upper.partitions ?? []).toEqual([])
    expect(upper.rooms ?? []).toEqual([])
    expect(upper.extension).toBeUndefined()
  })

  it('rejects invalid IDs, duplicate openings, invalid heights, slab thickness and versions', () => {
    const cfg = addFloor(base(), true)
    const building = levelsOf(cfg)
    expect(parseCabinConfig({ ...cfg, building: { ...building, activeFloorId: 'missing' } }).ok).toBe(false)
    expect(parseCabinConfig({ ...cfg, building: { ...building, floors: [building.floors[0], building.floors[0]] } }).ok).toBe(false)
    const invalid = structuredClone(cfg)
    invalid.building!.floors[1]!.dimensions.wallHeightM = Infinity
    expect(parseCabinConfig(invalid).ok).toBe(false)
    invalid.building!.floors[1]!.dimensions.wallHeightM = 2.4
    invalid.building!.floors[1]!.slabThicknessM = -0.2
    expect(parseCabinConfig(invalid).ok).toBe(false)
    expect(updateFloor(cfg, building.activeFloorId, { slabThicknessM: NaN })).toBe(cfg)
    expect(parseCabinConfig({ ...cfg, schemaVersion: 99 }).ok).toBe(false)
  })
})

describe('stacked geometry and existing pricing pipeline', () => {
  it('derives elevations from lower wall heights and upper slab thickness', () => {
    let cfg = addFloor(addFloor(base()))
    const floors = levelsOf(cfg).floors
    cfg = updateFloor(cfg, floors[1]!.id, { slabThicknessM: 0.3 })
    expect(floorPlacements(cfg).map((p) => p.elevationM)).toEqual([0, 2.6999999999999997, 5.3])
    cfg = switchFloor(cfg, floors[0]!.id)
    cfg = syncActiveFloor({ ...cfg, dimensions: { ...cfg.dimensions, wallHeightM: 3 } })
    const placements = floorPlacements(cfg)
    expect(placements[1]!.elevationM).toBeCloseTo(3.3)
    expect(placements[2]!.elevationM).toBeCloseTo(5.9)
  })

  it('uses rectangular intermediate walls and roof profiles only on the top level', () => {
    const cfg = addFloor(base())
    const [lower, upper] = floorPlacements(cfg)
    const lowerCfg = floorConfig(cfg, lower!.floor, false)
    expect(wallTopProfile(lowerCfg, 'front', true).every((p) => p.y === 2.4)).toBe(true)
    const upperCfg = floorConfig(cfg, upper!.floor, true)
    expect(Math.max(...wallTopProfile(upperCfg, 'front', true).map((p) => p.y))).toBeGreaterThan(2.4)
    expect(calculateQuantities(cfg).totalHeightM).toBeCloseTo(upper!.elevationM + totalHeight(upperCfg))
  })

  it('prices both floors, one roof and one transport, invariant to active floor and visibility', () => {
    const cfg = addFloor(base(), true)
    const b = calculateEstimate(cfg, DEMO_PRICING)
    const q = calculateQuantities(cfg)
    expect(q.floorAreaM2).toBe(40)
    expect(q.doorCount).toBe(2)
    expect(q.windowCount).toBe(4)
    expect(b.lines.filter((l) => l.id.endsWith('roof:structure'))).toHaveLength(1)
    expect(b.lines.filter((l) => l.id.endsWith('services:transport'))).toHaveLength(1)
    expect(b.lines.filter((l) => l.id.endsWith('floor:area'))).toHaveLength(2)
    const hidden = updateFloor(cfg, levelsOf(cfg).activeFloorId, { visible: false })
    const switched = switchFloor(hidden, levelsOf(cfg).floors[0]!.id)
    expect(calculateEstimate(switched, DEMO_PRICING)).toEqual(b)
    expect(b.vatCents).toBe(Math.round(b.subtotalCents * DEMO_PRICING.vat.percent / 100))
  })
})
