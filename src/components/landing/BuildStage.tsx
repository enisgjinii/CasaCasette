import { Environment, Html } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, useMemo, useRef, type RefObject } from 'react'
import * as THREE from 'three'
import type { AssemblyPart } from '@/components/viewer/assembly'
import { CabinModel } from '@/components/viewer/CabinModel'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { validateConfiguration } from '@/domain/validation/validate'
import { Fireflies, Landscape, WindowGlow, Wilderness, type Story } from './Scenery'

/** Share of the build timeline for floor, walls, openings and roof. */
const STAGES: [number, number][] = [[0, 0.16], [0.16, 0.52], [0.52, 0.72], [0.72, 1]]
const ignore = () => undefined

/** Camera path through the story: [scroll, azimuth°, elevation°, distance, look-at height]. */
const PATH: [number, number, number, number, number][] = [
  [0.0, 28, 8, 21, 3.0],
  [0.14, 48, 12, 15, 2.2],
  [0.24, 70, 38, 14, 0.8],
  [0.38, 25, 16, 13, 1.4],
  [0.52, -20, 10, 11, 1.4],
  [0.64, 35, 24, 15, 2.2],
  [0.76, 42, 38, 15, 1.4],
  [0.9, 15, 8, 20, 2.9],
  [1.0, 32, 9, 22, 3.1],
]

/** The configurator's own cabin model, its tagged parts flown in by scroll instead of by timer. */
function Cabin({ config, story }: { config: CabinConfiguration; story: RefObject<Story> }) {
  const group = useRef<THREE.Group>(null)
  const validation = useMemo(() => validateConfiguration(config), [config])
  useFrame(() => {
    const stages: THREE.Object3D[][] = STAGES.map(() => [])
    group.current?.traverse((object) => {
      const part = object.userData.assemble as AssemblyPart | undefined
      if (part) stages[part.stage]?.push(object)
    })
    const { build, lift } = story.current
    stages.forEach((parts, stage) => {
      const [from, to] = STAGES[stage]!
      const each = (to - from) / Math.max(1, parts.length * 0.6 + 0.4)
      parts.sort((a, b) => (a.userData.assemble as AssemblyPart).order - (b.userData.assemble as AssemblyPart).order)
      parts.forEach((object, i) => {
        const part = object.userData.assemble as AssemblyPart
        const k = THREE.MathUtils.clamp((build - from - i * each * 0.6) / each, 0, 1)
        const rest = (1 - k) ** 3
        object.visible = k > 0
        object.position.set(part.from[0] * rest, part.from[1] * rest + (stage === 3 ? lift * 2.6 : 0), part.from[2] * rest)
      })
    })
  })
  return (
    <group ref={group}>
      <CabinModel config={config} validation={validation} selection={null} showRoof interactive={false} onSelect={ignore} />
    </group>
  )
}

/** Scroll-driven camera with pointer parallax, and the light changing from sunset to dusk. */
function Director({ story, moving }: { story: RefObject<Story>; moving: boolean }) {
  const sun = useRef<THREE.DirectionalLight>(null)
  const fill = useRef<THREE.DirectionalLight>(null)
  const sky = useRef<THREE.HemisphereLight>(null)
  const eased = useRef(0)
  const look = useRef(new THREE.Vector2())
  const size = useThree((s) => s.size)
  useFrame(({ camera, pointer, scene, gl, clock }, delta) => {
    eased.current = moving ? THREE.MathUtils.damp(eased.current, story.current.scroll, 4, delta) : story.current.scroll
    const s = eased.current
    const i = Math.max(0, PATH.findIndex((k) => k[0] >= s) - 1)
    const a = PATH[i]!
    const b = PATH[Math.min(PATH.length - 1, i + 1)]!
    const k = THREE.MathUtils.smoothstep(b[0] === a[0] ? 0 : (s - a[0]) / (b[0] - a[0]), 0, 1)
    const at = (n: 1 | 2 | 3 | 4) => THREE.MathUtils.lerp(a[n], b[n], k)
    look.current.lerp(moving ? pointer : look.current.set(0, 0), 0.04)
    const azimuth = THREE.MathUtils.degToRad(at(1) + look.current.x * 7 + (moving ? Math.sin(clock.elapsedTime * 0.12) * 2.5 : 0))
    const elevation = THREE.MathUtils.degToRad(Math.max(5, at(2) - look.current.y * 4))
    const distance = at(3) * Math.max(1, 1.15 / (size.width / Math.max(1, size.height)))
    camera.position.set(Math.sin(azimuth) * Math.cos(elevation) * distance, at(4) + Math.sin(elevation) * distance, Math.cos(azimuth) * Math.cos(elevation) * distance)
    camera.lookAt(0, at(4), 0)

    const night = story.current.night
    scene.backgroundIntensity = 1 - night * 0.82
    scene.environmentIntensity = 0.7 - night * 0.55
    gl.toneMappingExposure = 0.95 - night * 0.1
    if (fill.current) fill.current.intensity = 1.1 - night * 0.9
    if (sky.current) sky.current.intensity = 0.6 - night * 0.45
    if (sun.current) {
      sun.current.intensity = 2.7 * (1 - night) + 0.3
      sun.current.color.set('#ffe0bc').lerp(new THREE.Color('#7f97d8'), night)
    }
  })
  return (
    <>
      <directionalLight ref={sun} position={[6, 9, 7]} castShadow shadow-mapSize={[2048, 2048]} shadow-radius={3} shadow-bias={-0.0002} shadow-normalBias={0.015}
        shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={12} shadow-camera-bottom={-12} />
      <directionalLight ref={fill} position={[-7, 5, -4]} color="#fff1e2" />
      <hemisphereLight ref={sky} args={['#f6f2ea', '#8a7660']} />
    </>
  )
}

export interface Pin { id: string; position: [number, number, number]; label: string }

interface Props {
  config: CabinConfiguration
  story: RefObject<Story>
  moving: boolean
  pins: Pin[]
}

export default function BuildStage({ config, story, moving, pins }: Props) {
  return (
    <Canvas shadows={{ type: THREE.PCFShadowMap }} dpr={[1, 1.6]} camera={{ fov: 30, near: 0.1, far: 600 }} gl={{ antialias: true }} onCreated={({ gl }) => { gl.toneMapping = THREE.NeutralToneMapping }}
      eventSource={typeof document === 'undefined' ? undefined : document.body} eventPrefix="client">
      <color attach="background" args={['#2a2026']} />
      <fog attach="fog" args={['#8a6a66', 60, 220]} />
      {/* The sunset is only the backdrop; the cabin is lit by the same sky as in the configurator. */}
      <Suspense fallback={null}>
        <Environment files="/environments/belfast_sunset_puresky.hdr" background="only" backgroundRotation={[0, 1.9, 0]} />
      </Suspense>
      <Suspense fallback={null}>
        <Environment files="/environments/autumn-field-1k.hdr" resolution={256} />
      </Suspense>
      <Director story={story} moving={moving} />
      <Landscape moving={moving} />
      <Suspense fallback={null}>
        <Wilderness />
      </Suspense>
      <Suspense fallback={null}>
        <Cabin config={config} story={story} />
      </Suspense>
      <WindowGlow config={config} story={story} />
      <Fireflies story={story} moving={moving} />
      {pins.map((pin) => (
        <Html key={pin.id} position={pin.position} center zIndexRange={[4, 0]} style={{ pointerEvents: 'none' }}>
          <span className="lp-pin"><i />{pin.label}</span>
        </Html>
      ))}
    </Canvas>
  )
}
