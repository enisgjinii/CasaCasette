#!/usr/bin/env node
/**
 * Builds the compact UI metadata for the opening models from the archived source catalog.
 *
 *   node scripts/build-catalog-manifest.mjs
 *
 * Inputs (read only):  reference/cabinplanner/catalog-full.json, catalog-asset-map.json, item_icons/
 *                      src/data/modelLibrary.generated.json   (normalised runtime models)
 * Outputs:             src/data/catalogMeta.generated.json    (one small record per runtime model)
 *                      public/models/thumbs/<model-id>.png    (only icons that map unambiguously to a runtime model)
 *
 * Rules
 * - The 724 catalog rows are NOT shipped: they describe prices/qualities/glazings of 69 geometries. Only per-model
 *   facts are extracted (nominal size, family, glazing options, source ident).
 * - Rows flagged `is_deleted` never make a model selectable. A model whose rows are all deleted is marked `archived`.
 * - A thumbnail is used only when every live row of the model agrees on one icon (otherwise the app draws a schematic).
 * - Prices and quality names from the source catalog are deliberately dropped: they are not CasaCasette data.
 */
import fs from 'node:fs'
import path from 'node:path'

const REF = 'reference/cabinplanner'
const THUMBS = 'public/models/thumbs'

const catalog = JSON.parse(fs.readFileSync(path.join(REF, 'catalog-full.json'), 'utf8'))
const assetMap = JSON.parse(fs.readFileSync(path.join(REF, 'catalog-asset-map.json'), 'utf8'))
const library = JSON.parse(fs.readFileSync('src/data/modelLibrary.generated.json', 'utf8'))

const idOfLocalObj = new Map(assetMap.map((a) => [a.source_obj, path.basename(a.local_obj, '.obj')]))
const libIds = new Set(library.map((m) => m.id))

// Source URLs mix encoded (%20) and raw ('50%') file names, so decode defensively.
const baseName = (u) => u.split('/').pop().replace(/%20/g, ' ')
const mode = (arr) => {
  const c = new Map()
  for (const v of arr) c.set(v, (c.get(v) ?? 0) + 1)
  return [...c.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
}

const rows = new Map() // model id -> rows
for (const r of catalog) {
  if (!r.obj_3d) continue
  const id = idOfLocalObj.get(baseName(r.obj_3d))
  if (!id) continue
  if (!libIds.has(id)) throw new Error(`Catalog maps to ${id} which is not in the runtime library`)
  rows.set(id, [...(rows.get(id) ?? []), r])
}

fs.rmSync(THUMBS, { recursive: true, force: true })
fs.mkdirSync(THUMBS, { recursive: true })

const meta = {}
const problems = []
for (const m of library) {
  const all = rows.get(m.id) ?? []
  const live = all.filter((r) => !r.is_deleted)
  const icons = [...new Set(live.map((r) => r.icon).filter(Boolean))]
  let thumb = null
  if (icons.length === 1) {
    // "/shared/item_icons/3/85x200-fullglass.png" -> reference/cabinplanner/item_icons/3/85x200-fullglass.png
    const src = path.join(REF, 'item_icons', icons[0].replace(/^\/shared\/item_icons\//, ''))
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(THUMBS, `${m.id}.png`))
      thumb = `/models/thumbs/${m.id}.png`
    } else problems.push(`${m.id}: icon file missing (${src})`)
  } else if (icons.length > 1) problems.push(`${m.id}: ambiguous icons, schematic used`)
  meta[m.id] = {
    thumb,
    archived: live.length === 0 && all.length > 0,
    sourceIdent: mode(all.map((r) => r.ident)) ?? null,
    sourceType: mode(live.map((r) => r.type)) ?? mode(all.map((r) => r.type)) ?? null,
    nominalWidthCm: mode(live.map((r) => r.width)) ?? null,
    nominalHeightCm: mode(live.map((r) => r.height)) ?? null,
    glazings: [...new Set(live.map((r) => r.glazing).filter(Boolean))].sort(),
    isDouble: live.some((r) => r.is_double),
  }
}

fs.writeFileSync('src/data/catalogMeta.generated.json', JSON.stringify(meta, null, 1))
const withThumb = Object.values(meta).filter((x) => x.thumb).length
const archived = Object.entries(meta).filter(([, x]) => x.archived).map(([k]) => k)
console.log(`${Object.keys(meta).length} models · ${withThumb} thumbnails copied · archived (all rows deleted): ${archived.join(', ') || 'none'}`)
problems.forEach((p) => console.log('  !', p))
