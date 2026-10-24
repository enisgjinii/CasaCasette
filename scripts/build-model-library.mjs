#!/usr/bin/env node
/**
 * Audits an OBJ/MTL folder and builds the model library used by the app.
 *
 *   node scripts/build-model-library.mjs [sourceDir]
 *
 * For every OBJ it: pairs the MTL (same file name, then the shared material library for any material that is
 * still undefined), measures the bounding box (source units: cm, Z up), decides which depth side faces
 * outwards, classifies it, and copies a normalised, slug-named copy into public/models/library/.
 * Output: src/data/modelLibrary.generated.json and docs/MODEL_AUDIT.md.
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const SRC = process.argv[2] ?? '/Users/enisgjini/Desktop/CabinPlanner-3D-Models/import-ready'
const OUT = 'public/models/library'
const TEX_OUT = path.join(OUT, 'textures')
const SHARED = 'MTL.mtl'

const slug = (s) =>
  s
    .toLowerCase()
    .replace(/\.obj$/, '')
    .replace(/%/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

const parseMtl = (text) => {
  const blocks = new Map()
  let cur = null
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*newmtl\s+(.+)$/.exec(line)
    if (m) {
      cur = m[1].trim()
      blocks.set(cur, [line])
    } else if (cur) blocks.get(cur).push(line)
  }
  return blocks
}

const shared = parseMtl(fs.readFileSync(path.join(SRC, SHARED), 'utf8'))
fs.rmSync(OUT, { recursive: true, force: true })
fs.mkdirSync(TEX_OUT, { recursive: true })

const files = fs.readdirSync(SRC)
const objs = files.filter((f) => f.endsWith('.obj')).sort()
const textures = new Map() // stored texture file -> models
const textureMissing = new Set()
const manifest = []
const problems = []

for (const f of objs) {
  const id = slug(f)
  const text = fs.readFileSync(path.join(SRC, f), 'utf8')
  let min = [Infinity, Infinity, Infinity]
  let max = [-Infinity, -Infinity, -Infinity]
  let faces = 0
  const used = new Set()
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith('v ')) {
      const p = line.trim().split(/\s+/).slice(1, 4).map(Number)
      for (let i = 0; i < 3; i++) {
        min[i] = Math.min(min[i], p[i])
        max[i] = Math.max(max[i], p[i])
      }
    } else if (line.startsWith('f ')) faces++
    else if (line.startsWith('usemtl')) used.add(line.slice(6).trim())
  }
  const size = max.map((v, i) => +(v - min[i]).toFixed(1))

  // materials: own MTL first, then the shared library for anything still undefined
  // MTL named in the OBJ's own `mtllib` line (the import-ready export points these at local files), else the same file name.
  const declared = /^mtllib\s+(.+)$/m.exec(text)?.[1]?.trim()
  const mtlFile = [declared, f.replace(/\.obj$/, '.mtl')].find((n) => n && files.includes(n))
  const own = mtlFile ? parseMtl(fs.readFileSync(path.join(SRC, mtlFile), 'utf8')) : new Map()
  const merged = new Map(own)
  const fromShared = []
  const missing = []
  let objText = text
  // Exporters are inconsistent about case ("GLASS-CLEAR" vs "Glass-Clear"): resolve to the defined spelling.
  for (const name of [...used]) {
    if (merged.has(name)) continue
    const ci = (map) => [...map.keys()].find((k) => k.toLowerCase() === name.toLowerCase())
    const inOwn = ci(own)
    const inShared = ci(shared)
    const target = inOwn ?? inShared
    if (!target) {
      missing.push(name)
      continue
    }
    if (target !== name) objText = objText.replaceAll(`usemtl ${name}`, `usemtl ${target}`)
    if (!merged.has(target)) {
      merged.set(target, (inOwn ? own : shared).get(target))
      if (!inOwn) fromShared.push(target)
    }
  }
  let mtlText = [...merged.values()].map((b) => b.join('\n')).join('\n')
  // Diffuse maps: copy each distinct image once (by content) and point the MTL at it. Only map_Kd is kept —
  // ambient/specular maps would tint the model. Paths are relative to the MTL's folder (import-ready layout).
  const rewritten = []
  for (const line of mtlText.split(/\r?\n/)) {
    const m = /^(\s*)(map_\w+)\s+(.+)$/i.exec(line)
    if (!m) {
      rewritten.push(line)
      continue
    }
    if (m[2].toLowerCase() !== 'map_kd') continue
    const rel = m[3].trim().replace(/\\/g, '/')
    const file = path.join(SRC, rel)
    if (!fs.existsSync(file)) {
      textureMissing.add(rel)
      continue
    }
    const hash = crypto.createHash('md5').update(fs.readFileSync(file)).digest('hex').slice(0, 8)
    const out = `${hash}-${path.basename(rel).replace(/[^A-Za-z0-9._-]+/g, '_')}`
    if (!fs.existsSync(path.join(TEX_OUT, out))) fs.copyFileSync(file, path.join(TEX_OUT, out))
    textures.set(out, [...(textures.get(out) ?? []), id])
    rewritten.push(`${m[1]}map_Kd /models/library/textures/${out}`)
  }
  mtlText = rewritten.join('\n')
  fs.writeFileSync(path.join(OUT, `${id}.obj`), objText.replace(/^mtllib.*$/m, `mtllib ${id}.mtl`))
  fs.writeFileSync(path.join(OUT, `${id}.mtl`), mtlText)

  // Z-up source: X = width, Y = depth, Z = height. flipDepth marks models whose larger protrusion (sill, hinges,
  // open flaps) is on the source +Y side. The loader mirrors every model that is NOT flagged, because that
  // protrusion belongs on the inside face (checked against CabinPlanner).
  const flipDepth = max[1] > -min[1] + 0.5
  manifest.push({
    id,
    source: f,
    obj: `/models/library/${id}.obj`,
    mtl: `/models/library/${id}.mtl`,
    widthCm: size[0],
    depthCm: size[1],
    heightCm: size[2],
    flipDepth,
    faces,
    materialsFromShared: fromShared,
    materialsMissing: missing,
  })
  if (missing.length) problems.push(`${f}: undefined materials ${missing.join(', ')}`)
}

fs.writeFileSync('src/data/modelLibrary.generated.json', JSON.stringify(manifest, null, 1))

console.log(`${manifest.length} models, ${problems.length} with undefined materials`)
problems.forEach((p) => console.log('  !', p))
console.log(`${textures.size} distinct texture images copied; ${textureMissing.size} referenced images not found`)
textureMissing.forEach((t) => console.log('  ! missing texture', t))
