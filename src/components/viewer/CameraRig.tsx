import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import type { ViewPreset } from '@/store/viewerStore'
import { useViewerStore } from '@/store/viewerStore'

export interface FramingBounds {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

interface Props {
  widthM: number
  depthM: number
  totalHeightM: number
  view: ViewPreset
  nonce: number
  animate: boolean
  autoRotate?: boolean
  framingScale?: number
  enabled?: boolean
  bounds?: FramingBounds
  /** Eye-level pose inside the active floor, used by the interior view. */
  interior?: { position: [number, number, number]; target: [number, number, number] }
}

const DIRS: Record<Exclude<ViewPreset, 'interior'>, THREE.Vector3> = {
  top: new THREE.Vector3(0, 1, 0.0001).normalize(),
  iso: new THREE.Vector3(0.78, 0.5, 1).normalize(),
  front: new THREE.Vector3(0, 0.12, 1).normalize(),
  back: new THREE.Vector3(0, 0.12, -1).normalize(),
  left: new THREE.Vector3(-1, 0.12, 0).normalize(),
  right: new THREE.Vector3(1, 0.12, 0).normalize(),
}

const FOV_DEG = 32

/** Camera pose that fits a footprint (overhang included) in a viewport of the given aspect ratio. */
export function framing(view: Exclude<ViewPreset, 'interior'>, W: number, D: number, H: number, aspect: number, overhang = 0.4, centre?: { x: number; z: number }, framingScale = 1) {
  const half = (FOV_DEG * Math.PI) / 360
  const halfMin = Math.atan(Math.tan(half) * Math.min(1, aspect))
  const radius = Math.hypot(W + 2 * overhang, D + 2 * overhang, H) / 2
  const dist = (radius * 1.2 * framingScale) / Math.sin(halfMin)
  const target = new THREE.Vector3(centre?.x ?? 0, H * 0.42, centre?.z ?? 0)
  return { position: target.clone().addScaledVector(DIRS[view], dist), target }
}

function framingSize(widthM: number, depthM: number, bounds?: FramingBounds) {
  if (!bounds) return { W: widthM, D: depthM, centre: undefined as { x: number; z: number } | undefined }
  return {
    W: Math.max(widthM, bounds.maxX - bounds.minX),
    D: Math.max(depthM, bounds.maxZ - bounds.minZ),
    centre: { x: (bounds.minX + bounds.maxX) / 2, z: (bounds.minZ + bounds.maxZ) / 2 },
  }
}

const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)

/** Orbit controls with sensible limits and eased transitions between view presets. */
export function CameraRig({ widthM, depthM, totalHeightM, view, nonce, animate, autoRotate, framingScale = 1, enabled = true, bounds, interior }: Props) {
  const camera = useThree((s) => s.camera)
  const invalidate = useThree((s) => s.invalidate)
  const controls = useRef<OrbitControlsImpl>(null)
  const goal = useRef<{ fromPos: THREE.Vector3; fromTarget: THREE.Vector3; toPos: THREE.Vector3; toTarget: THREE.Vector3; t: number } | null>(null)
  const first = useRef(true)
  // Indoors a wide lens is needed to take in a small room; the orbit presets keep the long one.
  useEffect(() => {
    const lens = camera as THREE.PerspectiveCamera
    lens.fov = view === 'interior' ? 76 : FOV_DEG
    lens.updateProjectionMatrix()
    invalidate()
  }, [view, camera, invalidate])
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height))
  const dims = useRef({ widthM, depthM, totalHeightM, aspect, bounds })
  dims.current = { widthM, depthM, totalHeightM, aspect, bounds }
  const interiorRef = useRef(interior)
  interiorRef.current = interior
  const interiorKey = view === 'interior' && interior ? `${interior.position.join()}|${interior.target.join()}` : ''
  /** Camera pose for a view: orbit presets fit the whole building, interior stands inside the active floor. */
  const poseFor = () => {
    const i = interiorRef.current
    if (view === 'interior' && i) return { position: new THREE.Vector3(...i.position), target: new THREE.Vector3(...i.target) }
    const { W, D, centre } = framingSize(dims.current.widthM, dims.current.depthM, dims.current.bounds)
    return framing(view === 'interior' ? 'iso' : view, W, D, dims.current.totalHeightM, dims.current.aspect, 0.4, centre, framingScale)
  }

  useEffect(() => {
    const c = controls.current
    if (!c) return
    const f = poseFor()
    if (first.current || !animate) {
      first.current = false
      camera.position.copy(f.position)
      c.target.copy(f.target)
      c.update()
      invalidate()
      // Demand-mode safety net: guarantee the first frames are painted even if rAF was throttled.
      const timers = [120, 600].map((ms) => setTimeout(invalidate, ms))
      return () => timers.forEach(clearTimeout)
    }
    goal.current = { fromPos: camera.position.clone(), fromTarget: c.target.clone(), toPos: f.position, toTarget: f.target, t: 0 }
    invalidate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, nonce, animate, interiorKey, camera, invalidate])

  // When the cabin grows, shrinks or gains an extension, keep the same relative framing instead of
  // letting the model clip or drift off centre.
  const fs = framingSize(widthM, depthM, bounds)
  const radius = Math.hypot(fs.W, fs.D, totalHeightM)
  const centreX = fs.centre?.x ?? 0
  const centreZ = fs.centre?.z ?? 0
  const lastFrame = useRef({ radius, centreX, centreZ })
  useEffect(() => {
    const c = controls.current
    const prev = lastFrame.current
    lastFrame.current = { radius, centreX, centreZ }
    const k = radius / prev.radius
    const dx = centreX - prev.centreX
    const dz = centreZ - prev.centreZ
    if (!c || goal.current) return
    if (Math.abs(k - 1) < 0.02 && Math.abs(dx) < 0.01 && Math.abs(dz) < 0.01) return
    const offset = camera.position.clone().sub(c.target).multiplyScalar(k)
    c.target.set(centreX, c.target.y * k, centreZ)
    camera.position.copy(c.target).add(offset)
    c.update()
    invalidate()
  }, [radius, centreX, centreZ, camera, invalidate])

  // Toolbar zoom buttons: dolly towards / away from the target, or re-frame the current view.
  const zoomCmd = useViewerStore((s) => s.zoom)
  const lastZoom = useRef(zoomCmd.nonce)
  useEffect(() => {
    const c = controls.current
    if (!c || zoomCmd.nonce === lastZoom.current) return
    lastZoom.current = zoomCmd.nonce
    if (zoomCmd.kind === 'fit') {
      const f = poseFor()
      goal.current = { fromPos: camera.position.clone(), fromTarget: c.target.clone(), toPos: f.position, toTarget: f.target, t: 0 }
    } else {
      const k = zoomCmd.kind === 'in' ? 0.8 : 1.25
      const offset = camera.position.clone().sub(c.target).multiplyScalar(k)
      goal.current = { fromPos: camera.position.clone(), fromTarget: c.target.clone(), toPos: c.target.clone().add(offset), toTarget: c.target.clone(), t: 0 }
    }
    invalidate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoomCmd, view, camera, invalidate])

  useFrame((_, dt) => {
    const g = goal.current
    const c = controls.current
    if (!g || !c) return
    g.t = Math.min(1, g.t + dt / 0.7)
    const k = ease(g.t)
    camera.position.lerpVectors(g.fromPos, g.toPos, k)
    c.target.lerpVectors(g.fromTarget, g.toTarget, k)
    c.update()
    if (g.t >= 1) goal.current = null
    else invalidate()
  })

  const span = Math.max(widthM, depthM, totalHeightM)
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enabled={enabled}
      enablePan={false}
      enableDamping
      dampingFactor={0.1}
      minDistance={view === 'interior' ? 0.3 : 2.5}
      maxDistance={Math.max(24, span * 4)}
      minPolarAngle={0}
      maxPolarAngle={Math.PI / 2 - 0.03}
      autoRotate={autoRotate}
      autoRotateSpeed={0.7}
    />
  )
}
