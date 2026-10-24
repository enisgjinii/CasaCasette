import { describe, expect, it } from 'vitest'
import { makeConfig } from '@/tests/helpers'
import { createDefaultExtension, clampExtension } from './operations'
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
