import { projectFloor } from '@/domain/building/levels'
import { describe, expect, it } from 'vitest'
import { makeConfig, win, door } from '@/tests/helpers'
import { validateConfiguration, technicalReviewNeeded } from './validate'
import { addOpening, autoFixOpenings, clampDimension, clampOpening, duplicateOpening, moveOpeningToWall } from '@/domain/cabin/operations'
import { calculateQuantities } from '@/domain/geometry/quantities'
import { parseCabinConfig, deserializeCabinConfig, serializeCabinConfig } from '@/domain/cabin/schema'
import { configReference } from '@/domain/cabin/reference'
import { createDefaultConfig } from '@/data/defaults'
import { DIMENSION_LIMITS } from '@/data/limits'
import { createDefaultExtension } from '@/domain/cabin/operations'

const codes = (cfg: ReturnType<typeof makeConfig>, id: string) => (validateConfiguration(cfg).openingIssues[id] ?? []).map((i) => i.code)

describe('dimensions', () => {
  it('accepts boundary values and clamps invalid input', () => {
    expect(validateConfiguration(makeConfig({ dimensions: { widthM: 2, depthM: 10, wallHeightM: 3.5 }, openings: [] })).valid).toBe(true)
    expect(clampDimension('widthM', -3)).toBe(DIMENSION_LIMITS.widthM.min)
    expect(clampDimension('widthM', 1e9)).toBe(DIMENSION_LIMITS.widthM.max)
    expect(clampDimension('depthM', Number.NaN)).toBe(DIMENSION_LIMITS.depthM.min)
    expect(clampDimension('wallHeightM', 2.349)).toBe(2.35)
  })

  it('flags out-of-range dimensions from imported data', () => {
    const r = validateConfiguration(makeConfig({ dimensions: { widthM: 12 }, openings: [] }))
    expect(r.valid).toBe(false)
    expect(r.issues[0]?.code).toBe('dimension-range')
  })

  it('advises technical review for large cabins on thin walls, without claiming safety', () => {
    expect(technicalReviewNeeded(makeConfig({ dimensions: { widthM: 8, depthM: 6 }, wallThicknessMm: 28 }))).toBe(true)
    expect(technicalReviewNeeded(makeConfig({ dimensions: { widthM: 8, depthM: 6 }, wallThicknessMm: 58 }))).toBe(false)
    expect(validateConfiguration(makeConfig({ dimensions: { widthM: 8, depthM: 6 }, wallThicknessMm: 28, openings: [] })).issues.map((i) => i.code)).toContain('technical-review')
  })
})

describe('extension access validation', () => {
  it('allows a centered entrance to open onto an attached veranda on all four walls', () => {
    for (const wall of ['front', 'back', 'left', 'right'] as const) {
      const cfg = makeConfig({ openings: [] })
      const ext = { ...createDefaultExtension(cfg, 'veranda', wall), offsetM: 1.1, widthM: 2.8, railing: { enabled: true, heightM: 1, entryGapM: 1.2 } }
      const entrance = door(`door-${wall}`, wall, ext.offsetM + (ext.widthM - 0.85) / 2)
      const report = validateConfiguration({ ...cfg, extension: ext, openings: [entrance] })
      expect(report.issues.filter((i) => i.code === 'extension-door-conflict')).toEqual([])
    }
  })

  it('reports a railing collision when the entry gap misses the door', () => {
    const cfg = makeConfig({ openings: [] })
    const ext = { ...createDefaultExtension(cfg, 'veranda'), offsetM: 0.5, widthM: 3, railing: { enabled: true, heightM: 1, entryGapM: 0.8 } }
    const report = validateConfiguration({ ...cfg, extension: ext, openings: [door('side-door', 'front', 0.7)] })
    expect(report.issues.filter((i) => i.code === 'extension-door-conflict')).toHaveLength(1)
  })
})

describe('opening validation', () => {
  it('accepts door and window inside the wall', () => {
    const cfg = makeConfig({ openings: [door('d', 'front', 0.8), win('w', 'front', 3)] })
    expect(validateConfiguration(cfg).valid).toBe(true)
  })

  it('rejects overlaps (including the minimum gap)', () => {
    expect(codes(makeConfig({ openings: [win('a', 'back', 1), win('b', 'back', 1.5)] }), 'a')).toContain('opening-overlap')
    expect(codes(makeConfig({ openings: [win('a', 'back', 1), win('b', 'back', 1.95)] }), 'a')).toContain('opening-overlap') // 0.1 m gap needed
    expect(codes(makeConfig({ openings: [win('a', 'back', 1), win('b', 'back', 2.0)] }), 'a')).toEqual([])
    expect(codes(makeConfig({ openings: [win('a', 'back', 1), win('b', 'left', 1)] }), 'a')).toEqual([])
  })

  it('enforces the corner margin and wall bounds', () => {
    expect(codes(makeConfig({ openings: [win('a', 'front', 0.05)] }), 'a')).toContain('opening-corner-margin')
    expect(codes(makeConfig({ openings: [win('a', 'front', 4.5)] }), 'a')).toContain('opening-out-of-bounds')
    expect(codes(makeConfig({ openings: [win('a', 'front', -1)] }), 'a')).toContain('opening-out-of-bounds')
  })

  it('rejects impossible sizes and openings taller than the wall', () => {
    expect(codes(makeConfig({ openings: [win('a', 'front', 1, { widthM: 0.1 })] }), 'a')).toContain('opening-size')
    expect(codes(makeConfig({ dimensions: { wallHeightM: 2 }, openings: [door('a', 'right', 1, { heightM: 2 })] }), 'a')).toContain('opening-too-tall')
  })

  it('does not crash and keeps openings (flagged) when dimensions shrink', () => {
    const cfg = makeConfig({ dimensions: { widthM: 2, depthM: 2, wallHeightM: 2 }, openings: [door('d', 'front', 3), win('w', 'left', 1.9)] })
    const r = validateConfiguration(cfg)
    expect(cfg.openings).toHaveLength(2)
    expect(r.valid).toBe(false)
    expect(() => calculateQuantities(cfg)).not.toThrow()
  })

  it('auto-fix clamps and separates openings without deleting any', () => {
    const cfg = makeConfig({ dimensions: { widthM: 3, depthM: 3, wallHeightM: 2.1 }, openings: [door('d', 'front', 2.9), win('w', 'front', 2.5), win('x', 'front', 0)] })
    const fixed = autoFixOpenings(cfg)
    expect(fixed.openings).toHaveLength(3)
    for (const o of fixed.openings) expect(o.offsetM).toBeGreaterThanOrEqual(0.2 - 1e-9)
    const d = fixed.openings.find((o) => o.id === 'd')!
    expect(d.offsetM + d.widthM).toBeLessThanOrEqual(3 - 0.2 + 1e-9)
    expect(clampOpening(cfg, cfg.openings[0]!).heightM).toBeLessThanOrEqual(2.0 + 1e-9)
  })
})

describe('opening operations', () => {
  it('duplicates an opening with its edited size and sill in a validated free spot', () => {
    const original = win('source', 'front', 0.5, { widthM: 0.7, heightM: 0.52, sillHeightM: 1.1 })
    const cfg = makeConfig({ openings: [original] })
    const result = duplicateOpening(cfg, original.id)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.opening).toMatchObject({ widthM: 0.7, heightM: 0.52, sillHeightM: 1.1, wall: 'front' })
    expect(result.opening.id).not.toBe(original.id)
    expect(validateConfiguration(result.config).openingIssues[result.opening.id]).toBeUndefined()
    expect(cfg.openings).toEqual([original])
  })
  it('adds an opening in free space and reports when a wall set is full', () => {
    const cfg = makeConfig()
    const res = addOpening(cfg, 'window-large')
    expect(res.ok).toBe(true)
    if (res.ok) expect(validateConfiguration(res.config).openingIssues[res.opening.id]).toBeUndefined()
    const full = makeConfig({
      dimensions: { widthM: 2, depthM: 2 },
      openings: (['front', 'back', 'left', 'right'] as const).map((w) => door(`d-${w}`, w, 0.3, { variant: 'door-double', widthM: 1.5 })),
    })
    expect(addOpening(full, 'window-large').ok).toBe(false)
  })

  it('moves an opening to another wall preserving intent', () => {
    const cfg = makeConfig({ openings: [win('w', 'front', 3), win('x', 'back', 3)] })
    const moved = moveOpeningToWall(cfg, 'w', 'back')
    const w = moved.find((o) => o.id === 'w')!
    expect(w.wall).toBe('back')
    expect(validateConfiguration({ ...cfg, openings: moved }).valid).toBe(true)
  })

  it('removing an opening changes net wall area', () => {
    const cfg = makeConfig()
    const before = calculateQuantities(cfg).netWallAreaM2
    const after = calculateQuantities({ ...cfg, openings: cfg.openings.slice(1) }).netWallAreaM2
    expect(after).toBeGreaterThan(before)
  })
})

describe('serialization', () => {
  it('round-trips a configuration', () => {
    const cfg = createDefaultConfig()
    const res = deserializeCabinConfig(serializeCabinConfig(cfg))
    expect(res.ok).toBe(true)
    if (res.ok) expect(res.value).toEqual(projectFloor(cfg))
  })

  it('rejects corrupted, malicious or malformed payloads', () => {
    expect(deserializeCabinConfig('{not json').ok).toBe(false)
    expect(parseCabinConfig(null).ok).toBe(false)
    expect(parseCabinConfig({ ...createDefaultConfig(), wallThicknessMm: 99 }).ok).toBe(false)
    expect(parseCabinConfig({ ...createDefaultConfig(), dimensions: { widthM: Infinity, depthM: 4, wallHeightM: 2.4 } }).ok).toBe(false)
    expect(parseCabinConfig({ ...createDefaultConfig(), dimensions: { widthM: -5, depthM: 4, wallHeightM: 2.4 } }).ok).toBe(false)
    expect(parseCabinConfig({ ...createDefaultConfig(), schemaVersion: 99 }).ok).toBe(false)
  })

  it('reference is deterministic and ignores name and ids', () => {
    const a = createDefaultConfig()
    const b = { ...a, name: 'Altro nome', id: 'zzz', openings: a.openings.map((o) => ({ ...o, id: o.id + 'x' })) }
    expect(configReference(a)).toBe(configReference(b))
    expect(configReference(a)).not.toBe(configReference({ ...a, wallThicknessMm: 58 }))
  })
})

import { pitchForTotalHeight } from '@/domain/cabin/operations'
import { totalHeight } from '@/domain/geometry/roofs'

describe('ridge height ↔ pitch', () => {
  it('round-trips: the pitch for a ridge height reproduces that height', () => {
    const cfg = makeConfig({ dimensions: { widthM: 6, depthM: 4, wallHeightM: 2.3 }, roof: { type: 'gable' } })
    const pitch = pitchForTotalHeight(cfg, 3.2)
    expect(totalHeight({ ...cfg, roof: { ...cfg.roof, pitchDeg: pitch } })).toBeCloseTo(3.2, 1)
  })
  it('clamps to the pitch limits', () => {
    const cfg = makeConfig({ dimensions: { widthM: 6, depthM: 4, wallHeightM: 2.3 } })
    expect(pitchForTotalHeight(cfg, 2.31)).toBe(5)
    expect(pitchForTotalHeight(cfg, 9)).toBe(35)
  })
  it('garage door is a door type that fits a wide wall', () => {
    const cfg = makeConfig({ openings: [] })
    const res = addOpening(cfg, 'door-garage', 'front')
    expect(res.ok).toBe(true)
    if (res.ok) expect(validateConfiguration(res.config).valid).toBe(true)
  })
})
