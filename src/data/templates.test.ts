import { describe, expect, it } from 'vitest'
import { validateConfiguration } from '@/domain/validation/validate'
import { TEMPLATES, TEMPLATE_CONFIGS, instantiateTemplate } from './templates'
import { presetOf } from './openingCatalog'

describe('starting templates', () => {
  it('exposes one descriptor and one configuration per template id', () => {
    expect(TEMPLATES.length).toBeGreaterThan(0)
    expect(Object.keys(TEMPLATE_CONFIGS).sort()).toEqual(TEMPLATES.map((t) => t.id).sort())
  })

  it.each(TEMPLATES.map((t) => t.id))('%s is a valid configuration', (id) => {
    const cfg = TEMPLATE_CONFIGS[id]
    expect(cfg.openings.length).toBeGreaterThan(0)
    const report = validateConfiguration(cfg)
    expect(report.issues.filter((i) => i.severity === 'error')).toEqual([])
    expect(report.openingIssues).toEqual({})
  })

  it('keeps the 237 × 209 garage door facing outwards', () => {
    const p = presetOf('door-garage')
    expect([Math.round(p.widthM * 100), Math.round(p.heightM * 100)]).toEqual([237, 209])
    expect(p.model?.rotate180).toBe(true)
  })

  it('instantiates a fresh project id so templates never collide in the library', () => {
    const a = instantiateTemplate('studio')
    const b = instantiateTemplate('studio')
    expect(a.id).not.toBe(b.id)
    expect(a.id).not.toBe(TEMPLATE_CONFIGS.studio.id)
    expect(a.name).toBe(b.name)
    expect(a.dimensions).toEqual(b.dimensions)
  })
})
