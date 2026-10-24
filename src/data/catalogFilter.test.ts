import { describe, expect, it } from 'vitest'
import { EMPTY_FILTER, filterCatalog } from './catalogFilter'
import { OPENING_IDS, OPENING_CATALOG, SELECTABLE_PRESETS, catalogByGroup } from './openingCatalog'
import catalogMeta from './catalogMeta.generated.json'
import library from './modelLibrary.generated.json'
import fs from 'node:fs'
import path from 'node:path'

describe('catalogue filtering', () => {
  it('returns every selectable model with no filters', () => {
    expect(filterCatalog(EMPTY_FILTER)).toHaveLength(SELECTABLE_PRESETS.length)
  })

  it('never offers archived (all-rows-deleted) models, but keeps them renderable', () => {
    const archived = OPENING_IDS.filter((id) => OPENING_CATALOG[id]!.archived)
    expect(archived.sort()).toEqual(['23', '920x700v', 'w5-1500x1980'])
    for (const id of archived) {
      expect(SELECTABLE_PRESETS.some((p) => p.variant === id)).toBe(false)
      expect(catalogByGroup().some((s) => s.items.some((p) => p.variant === id))).toBe(false)
      expect(OPENING_CATALOG[id]!.model).toBeDefined()
    }
  })

  it('filters by kind and by family', () => {
    expect(filterCatalog({ ...EMPTY_FILTER, kind: 'window' }).every((p) => p.kind === 'window')).toBe(true)
    const sliding = filterCatalog({ ...EMPTY_FILTER, group: 'door-sliding' })
    expect(sliding.length).toBeGreaterThan(3)
    expect(sliding.every((p) => p.group === 'door-sliding')).toBe(true)
  })

  it('searches by size, code and name, accepting × and x', () => {
    expect(filterCatalog({ ...EMPTY_FILTER, query: '95x211' }).length).toBeGreaterThan(0)
    expect(filterCatalog({ ...EMPTY_FILTER, query: '95×211' })).toEqual(filterCatalog({ ...EMPTY_FILTER, query: '95x211' }))
    expect(filterCatalog({ ...EMPTY_FILTER, query: 'w11' }).some((p) => p.code === 'W11')).toBe(true)
    expect(filterCatalog({ ...EMPTY_FILTER, query: 'garage' }).every((p) => p.group === 'door-garage')).toBe(true)
  })

  it('combines tokens (all must match) and reports no result for nonsense', () => {
    expect(filterCatalog({ ...EMPTY_FILTER, query: 'garage zzzz' })).toHaveLength(0)
    expect(filterCatalog({ ...EMPTY_FILTER, query: '###' })).toHaveLength(0)
  })
})

describe('catalogue metadata and thumbnails', () => {
  const meta = catalogMeta as Record<string, { thumb: string | null; archived: boolean }>

  it('has metadata for every runtime model and nothing else', () => {
    expect(Object.keys(meta).sort()).toEqual(library.map((m) => m.id).sort())
  })

  it('every thumbnail referenced exists on disk, and no unreferenced file is published', () => {
    const referenced = new Set<string>()
    for (const [id, m] of Object.entries(meta)) {
      if (!m.thumb) continue
      expect(m.thumb).toBe(`/models/thumbs/${id}.png`)
      expect(fs.existsSync(path.join(process.cwd(), 'public', m.thumb)), id).toBe(true)
      referenced.add(`${id}.png`)
    }
    const onDisk = fs.readdirSync(path.join(process.cwd(), 'public/models/thumbs'))
    expect(onDisk.sort()).toEqual([...referenced].sort())
  })

  it('is small enough to ship (the 724-row source catalogue is not bundled)', () => {
    expect(fs.statSync(path.join(process.cwd(), 'src/data/catalogMeta.generated.json')).size).toBeLessThan(40_000)
  })
})
