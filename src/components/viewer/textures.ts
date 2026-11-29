import * as THREE from 'three'
import type { RoofCovering, WoodTone } from '@/domain/cabin/types'

/** Size in metres covered by one wood texture tile; geometry UVs are divided by this. */
export const WOOD_TILE = { w: 1.2, h: 0.5 } as const
export const ROOF_TILE = 1

function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const TONES: Record<WoodTone, [number, number, number]> = {
  natural: [34, 46, 62],
  whitewash: [40, 20, 84],
  honey: [31, 58, 52],
  walnut: [26, 34, 34],
  red: [8, 40, 35],
  grey: [40, 4, 58],
}

function canvasTexture(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (ctx) draw(ctx, w, h)
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

const cache = new Map<string, THREE.CanvasTexture>()
const cached = (key: string, make: () => THREE.CanvasTexture) => {
  let t = cache.get(key)
  if (!t) cache.set(key, (t = make()))
  return t
}

/** Horizontal tongue-and-groove boards with gentle grain. */
export function woodTexture(tone: WoodTone): THREE.CanvasTexture {
  return cached(`wood:${tone}`, () =>
    canvasTexture((ctx, w, h) => {
      const [hue, sat, light] = TONES[tone]
      const rand = rng(1337)
      const boards = 5
      const bh = h / boards
      for (let b = 0; b < boards; b++) {
        const l = light + (rand() - 0.5) * 7
        ctx.fillStyle = `hsl(${hue + (rand() - 0.5) * 4} ${sat}% ${l}%)`
        ctx.fillRect(0, b * bh, w, bh)
        for (let i = 0; i < 46; i++) {
          const y = b * bh + rand() * bh
          ctx.strokeStyle = `hsla(${hue} ${sat + 8}% ${l - 14}% / ${0.06 + rand() * 0.14})`
          ctx.lineWidth = 0.6 + rand() * 1.4
          ctx.beginPath()
          ctx.moveTo(0, y)
          const wave = (rand() - 0.5) * 3
          ctx.bezierCurveTo(w * 0.3, y + wave, w * 0.6, y - wave, w, y + (rand() - 0.5) * 2)
          ctx.stroke()
        }
        if (rand() > 0.55) {
          const kx = rand() * w
          const ky = b * bh + bh * (0.3 + rand() * 0.4)
          ctx.fillStyle = `hsla(${hue} ${sat}% ${l - 22}% / 0.35)`
          ctx.beginPath()
          ctx.ellipse(kx, ky, 7 + rand() * 6, 3 + rand() * 2, 0, 0, Math.PI * 2)
          ctx.fill()
        }
        // groove between boards
        ctx.fillStyle = `hsla(${hue} ${sat}% ${light - 26}% / 0.55)`
        ctx.fillRect(0, b * bh, w, 2.2)
        ctx.fillStyle = 'rgba(255,255,255,0.10)'
        ctx.fillRect(0, b * bh + 2.2, w, 1.2)
      }
    }, 1024, 512),
  )
}

/** Canadian shingles (rows of tabs) or standing-seam steel. */
export function roofTexture(covering: RoofCovering): THREE.CanvasTexture {
  return cached(`roof:${covering}`, () =>
    canvasTexture((ctx, w, h) => {
      const rand = rng(99)
      if (covering === 'steel-moro') {
        ctx.fillStyle = '#5a4435'
        ctx.fillRect(0, 0, w, h)
        const ribs = 4
        const rw = w / ribs
        for (let i = 0; i < ribs; i++) {
          const g = ctx.createLinearGradient(i * rw, 0, (i + 1) * rw, 0)
          g.addColorStop(0, 'rgba(255,255,255,0.14)')
          g.addColorStop(0.08, 'rgba(0,0,0,0.30)')
          g.addColorStop(0.16, 'rgba(255,255,255,0.0)')
          g.addColorStop(1, 'rgba(0,0,0,0.06)')
          ctx.fillStyle = g
          ctx.fillRect(i * rw, 0, rw, h)
        }
        return
      }
      const base = covering === 'shingles-red' ? [9, 28, 35] : [120, 13, 32]
      const rows = 7
      const rh = h / rows
      const tabs = 3
      const tw = w / tabs
      for (let r = 0; r < rows; r++) {
        for (let c = -1; c < tabs; c++) {
          const x = c * tw + (r % 2 ? tw / 2 : 0)
          const l = base[2]! + (rand() - 0.5) * 5
          ctx.fillStyle = `hsl(${base[0]} ${base[1]}% ${l}%)`
          ctx.fillRect(x, r * rh, tw, rh)
          ctx.fillStyle = 'rgba(24,18,13,0.4)'
          ctx.fillRect(x, r * rh + rh - 2, tw, 2)
          ctx.fillRect(x, r * rh + rh * 0.4, 2, rh * 0.6)
        }
      }
      // Mineral granules break up the flat colour close up and blend in the mipmaps at a distance.
      const grain = ctx.getImageData(0, 0, w, h)
      for (let i = 0; i < grain.data.length; i += 4) {
        const value = (rand() - 0.5) * 25
        grain.data[i] = grain.data[i]! + value
        grain.data[i + 1] = grain.data[i + 1]! + value
        grain.data[i + 2] = grain.data[i + 2]! + value
      }
      ctx.putImageData(grain, 0, 0)
    }, 512, 512),
  )
}

/** Fired when an image texture finishes loading, so a demand-mode canvas knows to redraw. */
export const TEXTURE_EVENT = 'casa-texture'
export const notifyTexture = (): void => {
  window.dispatchEvent(new Event(TEXTURE_EVENT))
}

/** Real timber wall texture (16 planks per tile, tile = 1.6 m). Falls back to the procedural boards if missing. */
export const WALL_TEXTURE_URL = '/models/textures/bump_tex_wall.png'
const PLANK_TILE_M = 1.6
let plank: THREE.Texture | null = null
let plankFailed = false
const failListeners = new Set<() => void>()

export function plankTexture(onFail: () => void): THREE.Texture | null {
  if (plankFailed) return null
  failListeners.add(onFail)
  if (!plank) {
    plank = new THREE.TextureLoader().load(WALL_TEXTURE_URL, notifyTexture, undefined, () => {
      plankFailed = true
      failListeners.forEach((cb) => cb())
      notifyTexture()
    })
    plank.wrapS = plank.wrapT = THREE.RepeatWrapping
    plank.colorSpace = THREE.SRGBColorSpace
    plank.anisotropy = 8
    plank.repeat.set(WOOD_TILE.w / PLANK_TILE_M, WOOD_TILE.h / PLANK_TILE_M)
  }
  return plank
}

/** Loads an image texture; calls `onFail` (once) if the file is missing so the caller can use a procedural one. */
function loadFile(url: string, setup: (t: THREE.Texture) => void, onFail: () => void): THREE.Texture {
  const tex = new THREE.TextureLoader().load(url, notifyTexture, undefined, () => {
    onFail()
    notifyTexture()
  })
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  setup(tex)
  return tex
}

/** Seamless pine grain used for the timber roof (tile = 1 m, matching the roof UVs). */
export const ROOF_TIMBER_URL = '/models/textures/tex_wall_intg.png'
let roofTimber: THREE.Texture | null = null
export function roofTimberTexture(onFail: () => void): THREE.Texture {
  return (roofTimber ??= loadFile(ROOF_TIMBER_URL, () => undefined, onFail))
}

/** Log-end strip (left 7 % of the image): end grain with the notch pattern, used on the corner posts. 1 tile = 0.8 m = 8 logs. */
export const TENON_URL = '/models/textures/tex_tenon.png'
export const TENON_TILE_M = 0.8
const TENON_STRIP = 70 / 1024
/** End-grain strip for protruding log ends: u = 0..1 across the log, v in metres (0.1 m logs line up with the walls). */
let endGrain: THREE.Texture | null = null
export function endGrainTexture(onFail: () => void): THREE.Texture {
  return (endGrain ??= loadFile(
    TENON_URL,
    (t) => {
      t.repeat.set(TENON_STRIP, 1 / TENON_TILE_M)
      t.offset.set(0, 0)
    },
    onFail,
  ))
}

export function tenonTexture(heightM: number, onFail: () => void): THREE.Texture {
  return loadFile(
    TENON_URL,
    (t) => {
      t.repeat.set(TENON_STRIP, heightM / TENON_TILE_M)
      t.offset.set(0, 0)
    },
    onFail,
  )
}

/** Decking boards for the floor deck. */
export const FLOOR_URL = '/models/textures/terrace_floor.jpg'
let floorTex: THREE.Texture | null = null
export function floorBoardsTexture(onFail: () => void): THREE.Texture {
  return (floorTex ??= loadFile(FLOOR_URL, (t) => t.repeat.set(3, 3), onFail))
}

/** Clean longitudinal timber for integrated wall courses; supplied asset, shared across finishes. */
let jointTimber: THREE.Texture | null = null
export function jointTimberTexture(onFail: () => void): THREE.Texture {
  return (jointTimber ??= loadFile(ROOF_TIMBER_URL, (t) => {
    t.repeat.set(WOOD_TILE.w / 1.6, WOOD_TILE.h / 0.8)
  }, onFail))
}
