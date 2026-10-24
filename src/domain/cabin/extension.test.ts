import { describe, expect, it } from 'vitest'
import { makeConfig } from '@/tests/helpers'
import { createDefaultExtension, clampExtension, connectedExtensionPitch, EXTENSION_HEADROOM_M } from './operations'
import { calculateQuantities } from '@/domain/geometry/quantities'
import { validateConfiguration } from '@/domain/validation/validate'
import { parseCabinConfig } from './schema'
import { calculateEstimate } from '@/domain/pricing/calculate'
import { cloneDemoPricing } from '@/domain/pricing/demo-pricing'

describe('extension', () => {
  it('creates a valid default extension on a wall', () => {
    const cfg = makeConfig({ openings: [] })
    const ext = createDefaultExtension(cfg, 'veranda', 'front')
    const next = { ...cfg, extension: clampExtension(cfg, ext) }
    expect(validateConfiguration(next).valid).toBe(true)
    const q = calculateQuantities(next)
    expect(q.extension?.deckAreaM2).toBeGreaterThan(0)
  })

  it('zero extension leaves legacy quantities unchanged', () => {
    const cfg = makeConfig()
    const base = calculateQuantities(cfg)
    const noExt = calculateQuantities({ ...cfg, extension: undefined })
    expect(noExt.floorAreaM2).toBe(base.floorAreaM2)
    expect(noExt.netWallAreaM2).toBe(base.netWallAreaM2)
    expect(noExt.extension).toBeUndefined()
  })

  it('changing width or depth updates area and price', () => {
    const cfg = makeConfig({ openings: [] })
    const ext = clampExtension(cfg, createDefaultExtension(cfg, 'terrace', 'front'))
    const a = { ...cfg, extension: { ...ext, widthM: 2, depthM: 1.5 } }
    const b = { ...cfg, extension: { ...ext, widthM: 3, depthM: 2 } }
    const qa = calculateQuantities(a)
    const qb = calculateQuantities(b)
    expect(qb.extension!.deckAreaM2).toBeGreaterThan(qa.extension!.deckAreaM2)
    const pricing = cloneDemoPricing()
    const pa = calculateEstimate(a, pricing).totalCents
    const pb = calculateEstimate(b, pricing).totalCents
    expect(pb).toBeGreaterThan(pa)
  })

  it('derives a connected pitch that keeps headroom at every depth', () => {
    const cfg = makeConfig({ dimensions: { widthM: 6, depthM: 4, wallHeightM: 2.4 }, openings: [] })
    for (const depthM of [0.8, 1.2, 2, 3, 4, 6]) {
      const pitch = connectedExtensionPitch(cfg, depthM)
      expect(pitch).toBeGreaterThanOrEqual(0)
      expect(pitch).toBeLessThanOrEqual(15)
      const clearance = cfg.dimensions.wallHeightM - depthM * Math.tan((pitch * Math.PI) / 180)
      expect(clearance).toBeGreaterThanOrEqual(EXTENSION_HEADROOM_M - 0.02)
    }
  })

  it('keeps roofs at a safe zero pitch when the cabin wall is shorter than the headroom target', () => {
    const cfg = makeConfig({ dimensions: { wallHeightM: 2 }, openings: [] })
    expect(connectedExtensionPitch(cfg, 2)).toBe(0)
    const ext = clampExtension(cfg, createDefaultExtension(cfg, 'veranda'))
    const report = validateConfiguration({ ...cfg, extension: ext })
    expect(report.valid).toBe(true)
    expect(report.issues.some((i) => i.code === 'extension-headroom' && i.severity === 'warning')).toBe(true)
  })

  it('uses distinct roof surface and railing quantities for flat and gable roofs', () => {
    const cfg = makeConfig({ openings: [] })
    const base = clampExtension(cfg, createDefaultExtension(cfg, 'veranda'))
    const flat = calculateQuantities({ ...cfg, extension: { ...base, roofStyle: 'flat', roofPitchDeg: 0 } }).extension!
    const gable = calculateQuantities({ ...cfg, extension: { ...base, roofStyle: 'gable', roofPitchDeg: 20 } }).extension!
    expect(flat.roofAreaM2).toBeGreaterThan(0)
    expect(gable.roofAreaM2).toBeGreaterThan(flat.roofAreaM2)
    expect(flat.railingLengthM).toBeCloseTo(base.widthM - 0.12 - Math.min(base.railing.entryGapM, base.widthM - 0.32) + 2 * (base.depthM - 0.06))
  })

  it('re-derives the pitch when the extension depth changes, unless the roof is independent', () => {
    const cfg = makeConfig({ openings: [] })
    const ext = clampExtension(cfg, { ...createDefaultExtension(cfg, 'veranda', 'front'), depthM: 2 })
    expect(ext.roofPitchDeg).toBe(connectedExtensionPitch(cfg, 2))
    const independent = clampExtension(cfg, { ...ext, depthM: 3, roofIndependent: true, roofPitchDeg: 20 })
    expect(independent.roofPitchDeg).toBe(20)
  })

  it('reports invalid attachment states', () => {
    const cfg = makeConfig({ openings: [] })
    const ext = clampExtension(cfg, createDefaultExtension(cfg, 'veranda', 'front'))
    const bad = { ...cfg, extension: { ...ext, offsetM: -1, widthM: 99 } }
    const report = validateConfiguration(bad)
    expect(report.valid).toBe(false)
    expect(report.issues.some((i) => i.code.startsWith('extension'))).toBe(true)
  })

  it('migrates v1 projects', () => {
    const cfg = makeConfig()
    const v1 = { ...cfg, schemaVersion: 1, extension: undefined }
    const parsed = parseCabinConfig(v1)
    expect(parsed.ok).toBe(true)
    if (parsed.ok) expect(parsed.value.schemaVersion).toBe(2)
  })
})
