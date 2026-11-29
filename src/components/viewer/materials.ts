import * as THREE from 'three'
import type { FrameFinish, GlassTint, RoofCovering, WoodTone } from '@/domain/cabin/types'
import { endGrainTexture, jointTimberTexture, floorBoardsTexture, plankTexture, roofTexture, roofTimberTexture, woodTexture } from './textures'

export const ACCENT = '#9EBC05'
export const INVALID = '#FA1776'
export const SELECTION = '#9EBC05'

const store = new Map<string, THREE.Material>()
function get<T extends THREE.Material>(key: string, make: () => T): T {
  let m = store.get(key) as T | undefined
  if (!m) store.set(key, (m = make()))
  return m
}

export type Highlight = 'none' | 'hover' | 'selected'

const emissive = (m: THREE.MeshStandardMaterial, h: Highlight) => {
  m.emissive = new THREE.Color(ACCENT)
  m.emissiveIntensity = h === 'selected' ? 0.16 : h === 'hover' ? 0.08 : 0
}

export const wallMaterial = (tone: WoodTone, h: Highlight) =>
  get(`wall:${tone}:${h}`, () => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0 })
    const tint = { natural: '#cfc3b2', honey: '#dcae74', walnut: '#8a5f3d', grey: '#aeaca6', red: '#b02a20' }[tone]
    const fallback = () => {
      m.map = woodTexture(tone)
      m.color.set('#ffffff')
      m.needsUpdate = true
    }
    const real = plankTexture(fallback)
    if (real) {
      m.map = real
      m.bumpMap = real
      m.bumpScale = 0.012
      m.color.set(tint)
    } else fallback()
    emissive(m, h)
    return m
  })

export const roofMaterial = (covering: RoofCovering) =>
  get(`roof:${covering}`, () => {
    if (covering === 'timber') {
      const m = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0 })
      const fallback = () => {
        m.map = woodTexture('natural')
        m.needsUpdate = true
      }
      m.map = roofTimberTexture(fallback)
      m.bumpMap = m.map
      m.bumpScale = 1.2
      m.color.set('#a8998a')
      return m
    }
    return new THREE.MeshStandardMaterial({ map: roofTexture(covering), roughness: covering === 'steel-moro' ? 0.5 : 0.9, metalness: covering === 'steel-moro' ? 0.35 : 0 })
  })

export const roofEdgeMaterial = (covering: RoofCovering) =>
  get(`roofedge:${covering}`, () => {
    // Whatever the covering, the roof is boarded: timber shows on the underside and edges of the overhang.
    return new THREE.MeshStandardMaterial({ map: woodTexture('natural'), color: '#f0dcc0', roughness: 0.7 })
  })

/** Rafter / purlin ends under the roof edge. */
export const beamMaterial = () =>
  get('beam', () => {
    const m = new THREE.MeshStandardMaterial({ color: '#cdb595', roughness: 0.65 })
    m.map = jointTimberTexture(() => {
      m.map = woodTexture('natural')
      m.needsUpdate = true
    })
    return m
  })

export const FRAME_COLORS: Record<FrameFinish, string> = {
  natural: '#8f6b45',
  honey: '#a9702d',
  walnut: '#4f3722',
  white: '#eeece6',
  anthracite: '#3a3d40',
}

export const frameMaterial = (finish: FrameFinish, state: 'normal' | 'hover' | 'selected' | 'invalid') =>
  get(`frame:${finish}:${state}`, () => {
    const m = new THREE.MeshStandardMaterial({ color: FRAME_COLORS[finish], roughness: 0.6 })
    if (state === 'invalid') {
      m.color = new THREE.Color(INVALID)
      m.emissive = new THREE.Color(INVALID)
      m.emissiveIntensity = 0.35
    } else {
      m.emissive = new THREE.Color(ACCENT)
      m.emissiveIntensity = state === 'selected' ? 0.14 : state === 'hover' ? 0.07 : 0
    }
    return m
  })

export const glassMaterial = (tint: GlassTint = 'clear') =>
  get(`glass:${tint}`, () =>
    tint === 'tinted'
      ? new THREE.MeshStandardMaterial({ color: '#5b6a70', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.58, depthWrite: false })
      : new THREE.MeshStandardMaterial({ color: '#bfd7df', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.38, depthWrite: false }),
  )

export const doorLeafMaterial = (tone: WoodTone, finish: FrameFinish = 'natural') =>
  get(`door:${tone}:${finish}`, () =>
    finish === 'white' || finish === 'anthracite'
      ? new THREE.MeshStandardMaterial({ color: FRAME_COLORS[finish], roughness: 0.55 })
      : new THREE.MeshStandardMaterial({ map: woodTexture(tone), color: finish === 'natural' ? '#c9b49a' : FRAME_COLORS[finish], roughness: 0.7 }),
  )

export const handleMaterial = () => get('handle', () => new THREE.MeshStandardMaterial({ color: '#2b2b2a', roughness: 0.35, metalness: 0.8 }))
export const floorMaterial = (tone: WoodTone) =>
  get(`floor:${tone}`, () => {
    const m = new THREE.MeshStandardMaterial({ color: '#e6d3b6', roughness: 0.7 })
    m.map = floorBoardsTexture(() => {
      m.map = woodTexture(tone)
      m.needsUpdate = true
    })
    return m
  })
/** Sawn end of a protruding log: end grain with the notch pattern. */
export const endGrainMaterial = (tone: WoodTone) =>
  get(`endgrain:${tone}`, () => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 })
    m.color.set({ natural: '#cfc3b2', honey: '#dcae74', walnut: '#8a5f3d', grey: '#aeaca6', red: '#b02a20' }[tone])
    m.map = endGrainTexture(() => {
      m.map = woodTexture(tone)
      m.needsUpdate = true
    })
    return m
  })

/** Quiet longitudinal grain without painted screw heads or oversized black grooves. */
export const timberWallMaterial = (tone: WoodTone, highlight: Highlight) =>
  get(`jointwall:${tone}:${highlight}`, () => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.68, metalness: 0 })
    m.color.set({ natural: '#cfc3b2', honey: '#dcae74', walnut: '#8a5f3d', grey: '#aeaca6', red: '#b02a20' }[tone])
    m.map = jointTimberTexture(() => {
      m.map = woodTexture(tone)
      m.bumpMap = null
      m.color.set('#ffffff')
      m.needsUpdate = true
    })
    m.bumpMap = m.map
    m.bumpScale = 1.4
    emissive(m, highlight)
    return m
  })
