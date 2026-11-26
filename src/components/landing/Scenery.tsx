import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import * as THREE from 'three'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { framePlan, wallFrame } from '@/domain/geometry/walls'
import { Scatter, type Spot } from './Models'

/** Values the page writes on scroll and the scene reads every frame. */
export interface Story {
  /** 0..1 build position of the cabin. */
  build: number
  /** 0..1 scroll position through the whole story. */
  scroll: number
  /** 0 at golden hour, 1 at nightfall. */
  night: number
  /** 0..1 how far the roof is raised to show the inside. */
  lift: number
}

const ISLAND_M = 11

/** Small repeating ripple normals, generated so no extra download is needed. */
function rippleTexture() {
  const size = 256
  const data = new Uint8Array(size * size * 4)
  const wave = (x: number, y: number) =>
    Math.sin((x * 6 + y * 2) * Math.PI * 2 / size) + Math.sin((y * 11 - x * 3) * Math.PI * 2 / size) * 0.6 + Math.sin((x * 17 + y * 13) * Math.PI * 2 / size) * 0.25
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = new THREE.Vector3(wave(x - 1, y) - wave(x + 1, y), wave(x, y - 1) - wave(x, y + 1), 1.4).normalize()
      data.set([(n.x * 0.5 + 0.5) * 255, (n.y * 0.5 + 0.5) * 255, (n.z * 0.5 + 0.5) * 255, 255], (y * size + x) * 4)
    }
  }
  const texture = new THREE.DataTexture(data, size, size)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(14, 14)
  texture.needsUpdate = true
  return texture
}

/** A lawn peninsula surrounded by a rippling lake that mirrors the sunset. */
export function Landscape({ moving }: { moving: boolean }) {
  const { grass, water, ripple } = useMemo(() => {
    const load = (name: string, color: boolean) => {
      const texture = new THREE.TextureLoader().load(`/textures/ground/leafy_grass_${name}.jpg`)
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping
      texture.repeat.setScalar(12)
      if (color) texture.colorSpace = THREE.SRGBColorSpace
      return texture
    }
    const ripple = rippleTexture()
    return {
      ripple,
      grass: new THREE.MeshStandardMaterial({ map: load('diff', true), normalMap: load('nor_gl', false), color: '#a8a58a', roughness: 1 }),
      water: new THREE.MeshStandardMaterial({ color: '#27333a', metalness: 0.92, roughness: 0.09, normalMap: ripple, normalScale: new THREE.Vector2(0.07, 0.07) }),
    }
  }, [])
  const shore = useMemo(() => {
    const shape = new THREE.Shape()
    for (let i = 0; i <= 90; i++) {
      const a = (i / 90) * Math.PI * 2
      const r = ISLAND_M * (1 + 0.12 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 7))
      shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r)
    }
    const geometry = new THREE.ShapeGeometry(shape)
    const uv = geometry.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (ISLAND_M * 2), uv.getY(i) / (ISLAND_M * 2))
    return geometry
  }, [])
  useEffect(() => () => {
    shore.dispose()
    grass.dispose()
    water.dispose()
    ripple.dispose()
  }, [shore, grass, water, ripple])
  useFrame((_, delta) => {
    if (moving) ripple.offset.x += delta * 0.012
  })
  return (
    <>
      <mesh geometry={shore} material={grass} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.055, 0]} receiveShadow />
      <mesh material={water} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.2, 0]}>
        <circleGeometry args={[220, 64]} />
      </mesh>
    </>
  )
}

const noise = (i: number, k: number) => {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return v - Math.floor(v)
}

/** Spots on an arc around the cabin. Angles in radians; PI*1.5 is straight behind it. */
function arc(count: number, seed: number, from: number, to: number, near: number, far: number, small: number, big: number): Spot[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = from + (to - from) * ((i + noise(i, seed)) / count)
    const radius = near + noise(i, seed + 1) * (far - near)
    return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius, size: small + noise(i, seed + 2) * (big - small), turn: noise(i, seed + 3) * Math.PI * 2 }
  })
}

const PINES = arc(34, 1, Math.PI * 0.9, Math.PI * 1.95, 7.6, 10.8, 1.8, 4.6)
const FAR_PINES = arc(110, 7, 0, Math.PI * 2, 150, 166, 5, 11).map((s) => ({ ...s, y: -0.3 }))
const SHRUBS = arc(26, 13, Math.PI * 0.75, Math.PI * 2.25, 5.2, 9.5, 0.45, 0.85)
const FERNS = arc(46, 19, 0, Math.PI * 2, 4.8, 10.5, 0.55, 1.1)
const ROCKS = arc(26, 23, 0, Math.PI * 2, 10.2, 11.8, 0.35, 0.8)
const STUMPS: Spot[] = [{ x: 4.6, z: 3.4, size: 0.8, turn: 1 }, { x: -5.4, z: 2.2, size: 0.65, turn: 3 }]
// The scan is an upright cliff, so it is widened and lowered into a ridge on the far shore.
const MOUNTAINS: Spot[] = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2
  const radius = 185 + noise(i, 31) * 12
  return { x: Math.cos(angle) * radius, y: -3, z: Math.sin(angle) * radius, size: 1, stretch: [8.5, 1.1 + noise(i, 32) * 1.5, 3], turn: -angle - Math.PI / 2 }
})

/** Scanned pines, undergrowth and rocks on the island, with mountains across the lake. */
export function Wilderness() {
  return (
    <>
      <Scatter name="pine_sapling_small" spots={PINES} />
      <Scatter name="pine_sapling_small" spots={FAR_PINES} shadow={false} />
      <Scatter name="shrub_02" spots={SHRUBS} />
      <Scatter name="fern_02" spots={FERNS} />
      <Scatter name="rock_moss_set_01" spots={ROCKS} />
      <Scatter name="tree_stump_01" spots={STUMPS} />
      <Scatter name="mountainside" spots={MOUNTAINS} shadow={false} />
    </>
  )
}

/** Fireflies that appear as the evening falls. */
export function Fireflies({ story, moving }: { story: RefObject<Story>; moving: boolean }) {
  const points = useRef<THREE.Points>(null)
  const seeds = useMemo(() => Array.from({ length: 140 }, (_, i) => {
    const r = (k: number) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v) }
    return { radius: 3.2 + r(1) * 6, angle: r(2) * Math.PI * 2, height: 0.2 + r(3) * 3.2, speed: 0.05 + r(4) * 0.2 }
  }), [])
  const positions = useMemo(() => new Float32Array(seeds.length * 3), [seeds])
  useFrame(({ clock }) => {
    const p = points.current
    if (!p) return
    const time = moving ? clock.elapsedTime : 0
    seeds.forEach((s, i) => {
      const a = s.angle + time * s.speed
      positions.set([Math.cos(a) * s.radius, s.height + Math.sin(time * s.speed * 6 + i) * 0.18, Math.sin(a) * s.radius], i * 3)
    })
    p.geometry.getAttribute('position').needsUpdate = true
    ;(p.material as THREE.PointsMaterial).opacity = 0.15 + story.current.night * 0.85
  })
  return (
    <points ref={points} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#ffd77a" size={0.055} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  )
}

/** Warm light behind every window and inside the cabin once it is dusk. */
export function WindowGlow({ config, story }: { config: CabinConfiguration; story: RefObject<Story> }) {
  const group = useRef<THREE.Group>(null)
  const lamp = useRef<THREE.PointLight>(null)
  const material = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffbd66', transparent: true, opacity: 0, toneMapped: false }), [])
  useEffect(() => () => material.dispose(), [material])
  useFrame(() => {
    const night = story.current.night
    const built = story.current.build > 0.98
    material.opacity = built ? night * 0.92 : 0
    if (lamp.current) lamp.current.intensity = built ? night * 9 : 0
    if (group.current) group.current.visible = built && night > 0.01
  })
  return (
    <>
      <group ref={group}>
        {config.openings.map((o) => {
          const frame = wallFrame(o.wall, config.dimensions.widthM, config.dimensions.depthM)
          const [x, z] = framePlan(frame, o.offsetM + o.widthM / 2, -0.005)
          const glassHeight = o.kind === 'door' ? o.heightM * 0.45 : o.heightM - 0.14
          const y = o.kind === 'door' ? o.sillHeightM + o.heightM * 0.72 : o.sillHeightM + o.heightM / 2
          return (
            <mesh key={o.id} position={[x, y, z]} rotation={[0, frame.rotationY, 0]} material={material}>
              <planeGeometry args={[o.widthM - 0.14, glassHeight]} />
            </mesh>
          )
        })}
      </group>
      <pointLight ref={lamp} position={[0, 1.2, config.dimensions.depthM / 2 + 0.7]} color="#ffb25c" intensity={0} distance={9} decay={1.6} />
    </>
  )
}
