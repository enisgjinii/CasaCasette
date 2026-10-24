import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { OPENING_LIMITS } from '@/data/limits'
import { NON_OPENING_MODELS, OPENING_CATALOG, OPENING_IDS, RATE_GROUPS, catalogByGroup } from '@/data/openingCatalog'
import { addOpening } from '@/domain/cabin/operations'
import { calculateEstimate } from '@/domain/pricing/calculate'
import { DEMO_PRICING } from '@/domain/pricing/demo-pricing'
import { validateConfiguration } from '@/domain/validation/validate'
import { makeConfig } from '@/tests/helpers'
import library from './modelLibrary.generated.json'

const pub = (url: string) => path.join(process.cwd(), 'public', url)

describe('imported model library', () => {
  it('has an OBJ and an MTL on disk for every entry, and every material the OBJ uses is defined', () => {
    for (const e of library) {
      expect(fs.existsSync(pub(e.obj)), e.obj).toBe(true)
      expect(fs.existsSync(pub(e.mtl)), e.mtl).toBe(true)
      const defined = new Set([...fs.readFileSync(pub(e.mtl), 'utf8').matchAll(/^newmtl\s+(.+)$/gm)].map((m) => m[1]!.trim()))
      const used = new Set([...fs.readFileSync(pub(e.obj), 'utf8').matchAll(/^usemtl\s+(.+)$/gm)].map((m) => m[1]!.trim()))
      for (const name of used) expect(defined.has(name), `${e.id}: material ${name}`).toBe(true)
    }
  })

  it('every texture an MTL points at exists on disk (nothing falls back to a procedural material)', () => {
    for (const e of library) {
      const refs = [...fs.readFileSync(pub(e.mtl), 'utf8').matchAll(/^\s*map_Kd\s+(.+)$/gim)].map((m) => m[1]!.trim())
      for (const url of refs) expect(fs.existsSync(pub(url)), `${e.id}: ${url}`).toBe(true)
    }
  })

  it('has sane, centimetre-scale bounding boxes', () => {
    for (const e of library) {
      expect(e.widthCm).toBeGreaterThan(30)
      expect(e.heightCm).toBeGreaterThan(30)
      expect(e.depthCm).toBeLessThan(400)
    }
  })

  it('classifies every model as an opening, a duplicate or a staircase', () => {
    const skipped = library.filter((e) => NON_OPENING_MODELS.test(e.id)).map((e) => e.id)
    expect(skipped.sort()).toEqual(['115', '119', '120', '121', '122', '136', 'stairs-flexiblo-2633'].sort())
    const ids = new Set(OPENING_IDS)
    for (const e of library) if (!NON_OPENING_MODELS.test(e.id)) expect(ids.has(e.id) || ['d2-850x1980-50', '22', '24'].includes(e.id), e.id).toBe(true)
  })

  it('every catalogue entry respects the opening limits for its kind', () => {
    for (const id of OPENING_IDS) {
      const p = OPENING_CATALOG[id]!
      const lim = OPENING_LIMITS[p.kind]
      expect(p.widthM, `${id} width`).toBeGreaterThanOrEqual(lim.widthM.min)
      expect(p.widthM, `${id} width`).toBeLessThanOrEqual(lim.widthM.max)
      expect(p.heightM, `${id} height`).toBeGreaterThanOrEqual(lim.heightM.min)
      expect(p.heightM, `${id} height`).toBeLessThanOrEqual(lim.heightM.max)
      expect(p.sillHeightM, `${id} sill`).toBeGreaterThanOrEqual(lim.sillHeightM.min)
      expect(p.sillHeightM, `${id} sill`).toBeLessThanOrEqual(lim.sillHeightM.max)
    }
  })

  it('every entry can be placed in a roomy cabin without creating an invalid project, and is priced', () => {
    const roomy = makeConfig({ dimensions: { widthM: 10, depthM: 8, wallHeightM: 3 }, openings: [], wallThicknessMm: 58 })
    for (const id of OPENING_IDS) {
      const res = addOpening(roomy, id, 'front')
      expect(res.ok, id).toBe(true)
      if (!res.ok) continue
      expect(validateConfiguration(res.config).openingIssues[res.opening.id], id).toBeUndefined()
      const price = calculateEstimate(res.config, DEMO_PRICING)
      const line = price.lines.find((l) => l.id === `opening:${OPENING_CATALOG[id]!.group}`)
      expect(line?.costCents, id).toBeGreaterThan(0)
    }
  })

  it('has a price family and at least one entry for every family', () => {
    for (const g of RATE_GROUPS) expect(DEMO_PRICING.openings[g]).toBeDefined()
    expect(catalogByGroup().map((s) => s.group).sort()).toEqual([...RATE_GROUPS].sort())
  })
})
