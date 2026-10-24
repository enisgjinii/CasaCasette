import * as THREE from 'three'
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js'
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js'
import { MODEL_TEXTURE_DIR, type ModelSpec } from '@/data/modelCatalog'
import { glassMaterial } from './materials'
import type { FrameFinish, GlassTint } from '@/domain/cabin/types'
import { useModelStatus } from '@/store/modelStatusStore'
import { notifyTexture, woodTexture } from './textures'

export interface LoadedModel {
  /** Z-up source data rotated to Y-up. Clone before use. */
  object: THREE.Group
  size: THREE.Vector3
  center: THREE.Vector3
}

const cache = new Map<string, Promise<LoadedModel | null>>()

const imageProbe = new Map<string, Promise<boolean>>()
/** Test hook: forget which texture files exist. */
export const resetImageProbe = (): void => imageProbe.clear()
async function isImage(url: string): Promise<boolean> {
  let p = imageProbe.get(url)
  if (!p) imageProbe.set(url, (p = probeImage(url)))
  return p
}

async function probeImage(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: 'HEAD' })
    return res.ok && (res.headers.get('content-type') ?? '').startsWith('image/')
  } catch {
    return false
  }
}

/**
 * Rewrites an .mtl so that only diffuse maps remain, pointing at `public/models/textures/<file name>`,
 * and drops maps whose files are missing. Returns the names of materials that lost their texture.
 */
export async function normalizeMtl(text: string): Promise<{ text: string; textureless: Set<string> }> {
  const textureless = new Set<string>()
  const out: string[] = []
  let current = ''
  for (const line of text.split(/\r?\n/)) {
    const mat = /^\s*newmtl\s+(.+)$/.exec(line)
    if (mat?.[1]) current = mat[1].trim()
    const map = /^\s*(map_\w+)\s+(.+)$/i.exec(line)
    if (!map?.[1] || !map[2]) {
      out.push(line)
      continue
    }
    if (map[1].toLowerCase() !== 'map_kd') continue // ambient/specular maps would tint the model wrongly
    const value = map[2].trim()
    // Library MTLs carry absolute URLs (per-model, de-duplicated images); loose MTLs fall back to a flat folder by file name.
    const url = value.startsWith('/') ? value : MODEL_TEXTURE_DIR + (value.split(/[\\/]/).pop() ?? '')
    if (await isImage(url)) out.push(`map_Kd ${url}`)
    else textureless.add(current)
  }
  return { text: out.join('\n'), textureless }
}

const WOOD = /^(wd-|wood)/i
const METAL = /^(mtl[-_]|anthracite)/i

const textureCache = new Map<string, THREE.Texture>()
function overrideTexture(url: string, rotate: boolean): THREE.Texture {
  const key = `${url}|${rotate}`
  let tex = textureCache.get(key)
  if (!tex) {
    tex = new THREE.TextureLoader().load(url, notifyTexture)
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 8
    if (rotate) {
      tex.center.set(0.5, 0.5)
      tex.rotation = Math.PI / 2
    }
    textureCache.set(key, tex)
  }
  return tex
}

const TOP_GLASS_DOOR = /\/d(2|5|11)(-218)?-/

function upgradeMaterial(mat: THREE.Material, textureless: Set<string>, wood?: ModelSpec['wood'], rotateMaps = false): THREE.Material | null {
  const name = mat.name
  if (/^GDLM|SHADOW/i.test(name)) return null
  if (/^(glass|stiklas)/i.test(name)) {
    const g = glassMaterial('clear').clone()
    g.userData.role = 'glass'
    return g
  }
  const old = mat as THREE.MeshPhongMaterial
  if (WOOD.test(name) && wood) {
    const g = 1 - (wood.darken ?? 0)
    const m = new THREE.MeshStandardMaterial({ name, map: overrideTexture(wood.url, Boolean(wood.rotate)), color: wood.tint ? new THREE.Color(wood.tint) : new THREE.Color(g, g, g), roughness: 0.55, metalness: wood.darken ? 0.1 : 0 })
    m.userData.role = 'door-leaf'
    return m
  }
  if (WOOD.test(name) && (!old.map || textureless.has(name))) {
    const m = new THREE.MeshStandardMaterial({ name, map: woodTexture('natural'), roughness: 0.7, color: '#e6cfa8' })
    m.userData.role = 'wood'
    return m
  }
  const next = new THREE.MeshStandardMaterial({
    name,
    color: old.color?.clone() ?? new THREE.Color('#bbb'),
    map: old.map ?? null,
    roughness: METAL.test(name) ? 0.35 : 0.65,
    metalness: METAL.test(name) ? 0.75 : 0,
  })
  if (next.map) {
    next.map.wrapS = next.map.wrapT = THREE.RepeatWrapping
    next.map.colorSpace = THREE.SRGBColorSpace
    if (rotateMaps) {
      next.map = next.map.clone()
      next.map.center.set(0.5, 0.5)
      next.map.rotation = Math.PI / 2
      next.map.needsUpdate = true
    }
  }
  if (WOOD.test(name)) next.userData.role = 'wood'
  if (old.opacity < 1) {
    next.transparent = true
    next.opacity = old.opacity
  }
  return next
}

async function load(spec: ModelSpec): Promise<LoadedModel | null> {
  const status = useModelStatus.getState()
  status.begin()
  const result = await loadUnsafe(spec)
  useModelStatus.getState().end(result ? undefined : spec.obj)
  return result
}

async function loadUnsafe(spec: ModelSpec): Promise<LoadedModel | null> {
  try {
    const [objRes, mtlRes] = await Promise.all([fetch(spec.obj), fetch(spec.mtl)])
    if (!objRes.ok) return null
    const objText = await objRes.text()
    if (objText.trimStart().startsWith('<')) return null // dev-server HTML fallback: file missing
    const { text, textureless } = mtlRes.ok ? await normalizeMtl(await mtlRes.text()) : { text: '', textureless: new Set<string>() }
    const materials = new MTLLoader().parse(text, '')
    materials.preload()
    const raw = new OBJLoader().setMaterials(materials).parse(objText)

    raw.traverse((child) => {
      const mesh = child as THREE.Mesh
      if (!mesh.isMesh) return
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      const next = list.map((m) => upgradeMaterial(m, textureless, spec.wood, spec.rotateMaps))
      // Source panels are often single-sided; without this a leaf seen from its back face disappears.
      next.forEach((m) => { if (m) m.side = THREE.DoubleSide })
      if (next.every((m) => m === null)) mesh.visible = false
      else mesh.material = Array.isArray(mesh.material) ? next.map((m) => m ?? glassMaterial()) : (next[0] as THREE.Material)
      mesh.castShadow = true
      mesh.receiveShadow = true
    })

    const object = new THREE.Group()
    raw.rotation.x = -Math.PI / 2 // Z-up → Y-up
    // Source depth axis is Y. Verified against CabinPlanner: the side with the larger protrusion (sill, hinges)
    // belongs on the inside here, so the models are mirrored unless flagged.
    if (!spec.flipDepth) raw.scale.y = -1
    // CabinPlanner shows the "top glass" doors (glass above, panel below); their source files hold the glass in the lower half.
    if (TOP_GLASS_DOOR.test(spec.obj)) raw.scale.z = -1
    object.add(raw)
    object.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(object, true)
    if (box.isEmpty()) return null
    return { object, size: box.getSize(new THREE.Vector3()), center: box.getCenter(new THREE.Vector3()) }
  } catch (error) {
    console.warn('Model failed to load, using the built-in mesh instead', spec.obj, error)
    return null
  }
}

/** Loads (once) and caches a model; resolves to null when it cannot be used. */
export function loadModel(spec: ModelSpec): Promise<LoadedModel | null> {
  const key = spec.obj + '|' + spec.mtl + (spec.flipDepth ? '|f' : '') + (spec.rotateMaps ? '|r' : '') + (spec.wood ? `|w${spec.wood.rotate ? 'r' : ''}` : '')
  let p = cache.get(key)
  if (!p) cache.set(key, (p = load(spec)))
  return p
}


// ---- visual finishes -------------------------------------------------------------------------------------------
const WOOD_MULT: Partial<Record<FrameFinish, string>> = { honey: '#f0b565', walnut: '#a0724a' }
const PAINT: Partial<Record<FrameFinish, { color: string; roughness: number; metalness: number }>> = {
  white: { color: '#f1efe9', roughness: 0.55, metalness: 0 },
  anthracite: { color: '#3a3d40', roughness: 0.45, metalness: 0.15 },
}
const finishMaterials = new Map<string, THREE.Material>()

/** Derived material for a frame finish / glass tint. Cached per source material, so repeated openings share GPU resources. */
function finished(mat: THREE.Material, finish: FrameFinish, tint: GlassTint): THREE.Material {
  const role = mat.userData.role as string | undefined
  if (role === 'glass') {
    if (tint === 'clear') return mat
    return cached(mat, `tint`, () => {
      const m = (mat as THREE.MeshStandardMaterial).clone()
      m.color = new THREE.Color('#5b6a70')
      m.opacity = Math.max(m.opacity, 0.58)
      return m
    })
  }
  if ((role === 'wood' || role === 'door-leaf') && finish !== 'natural') {
    return cached(mat, finish, () => {
      const m = (mat as THREE.MeshStandardMaterial).clone()
      const paint = PAINT[finish]
      if (paint) {
        m.map = null
        m.color = new THREE.Color(paint.color)
        m.roughness = paint.roughness
        m.metalness = paint.metalness
      } else m.color = m.color.clone().multiply(new THREE.Color(WOOD_MULT[finish]!))
      m.needsUpdate = true
      return m
    })
  }
  return mat
}

function cached(mat: THREE.Material, kind: string, make: () => THREE.Material): THREE.Material {
  const key = `${mat.uuid}|${kind}`
  let m = finishMaterials.get(key)
  if (!m) finishMaterials.set(key, (m = make()))
  return m
}

/** `count` independent copies of a model with frame finish and glass tint applied (geometry and textures stay shared). */
export function finishedClones(model: LoadedModel, count: number, finish: FrameFinish, tint: GlassTint): THREE.Group[] {
  return Array.from({ length: count }, () => {
    const clone = model.object.clone(true)
    clone.traverse((child) => {
      const mesh = child as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map((m) => finished(m, finish, tint)) : finished(mesh.material, finish, tint)
    })
    return clone
  })
}
