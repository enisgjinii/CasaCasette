import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import type { ViewPreset } from '@/store/viewerStore'
import { useViewerStore } from '@/store/viewerStore'

interface Props {
  widthM: number
  depthM: number
  totalHeightM: number
  view: ViewPreset
  nonce: number
  animate: boolean
  autoRotate?: boolean
  enabled?: boolean
}

const DIRS: Record<ViewPreset, THREE.Vector3> = {
  iso: new THREE.Vector3(0.78, 0.5, 1).normalize(),
  front: new THREE.Vector3(0, 0.12, 1).normalize(),
  back: new THREE.Vector3(0, 0.12, -1).normalize(),
  left: new THREE.Vector3(-1, 0.12, 0).normalize(),
  right: new THREE.Vector3(1, 0.12, 0).normalize(),
}

const FOV_DEG = 32

/** Camera pose that fits the cabin (overhang included) in a viewport of the given aspect ratio. */
export function framing(view: ViewPreset, W: number, D: number, H: number, aspect: number, overhang = 0.4) {
  const half = (FOV_DEG * Math.PI) / 360
  const halfMin = Math.atan(Math.tan(half) * Math.min(1, aspect))
  const radius = Math.hypot(W + 2 * overhang, D + 2 * overhang, H) / 2
  const dist = (radius * 1.2) / Math.sin(halfMin)
  const target = new THREE.Vector3(0, H * 0.42, 0)
  return { position: target.clone().addScaledVector(DIRS[view], dist), target }
}

const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)

/** Orbit controls with sensible limits and eased transitions between view presets. */
export function CameraRig({ widthM, depthM, totalHeightM, view, nonce, animate, autoRotate, enabled = true }: Props) {
  const camera = useThree((s) => s.camera)
  const invalidate = useThree((s) => s.invalidate)
  const controls = useRef<OrbitControlsImpl>(null)
  const goal = useRef<{ fromPos: THREE.Vector3; fromTarget: THREE.Vector3; toPos: THREE.Vector3; toTarget: THREE.Vector3; t: number } | null>(null)
  const first = useRef(true)
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height))
  const dims = useRef({ widthM, depthM, totalHeightM, aspect })
  dims.current = { widthM, depthM, totalHeightM, aspect }

  useEffect(() => {
    const c = controls.current
    if (!c) return
    const f = framing(view, dims.current.widthM, dims.current.depthM, dims.current.totalHeightM, dims.current.aspect)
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
  }, [view, nonce, animate, camera, invalidate])

  // When the cabin grows or shrinks, keep the same relative framing instead of letting it clip or float away.
  const radius = Math.hypot(widthM, depthM, totalHeightM)
  const lastRadius = useRef(radius)
  useEffect(() => {
    const c = controls.current
    const k = radius / lastRadius.current
    lastRadius.current = radius
    if (!c || Math.abs(k - 1) < 0.02 || goal.current) return
    const offset = camera.position.clone().sub(c.target).multiplyScalar(k)
    c.target.y *= k
    camera.position.copy(c.target).add(offset)
    c.update()
    invalidate()
  }, [radius, camera, invalidate])

  // Toolbar zoom buttons: dolly towards / away from the target, or re-frame the current view.
  const zoomCmd = useViewerStore((s) => s.zoom)
  const lastZoom = useRef(zoomCmd.nonce)
  useEffect(() => {
    const c = controls.current
    if (!c || zoomCmd.nonce === lastZoom.current) return
    lastZoom.current = zoomCmd.nonce
    if (zoomCmd.kind === 'fit') {
      const f = framing(view, dims.current.widthM, dims.current.depthM, dims.current.totalHeightM, dims.current.aspect)
      goal.current = { fromPos: camera.position.clone(), fromTarget: c.target.clone(), toPos: f.position, toTarget: f.target, t: 0 }
    } else {
      const k = zoomCmd.kind === 'in' ? 0.8 : 1.25
      const offset = camera.position.clone().sub(c.target).multiplyScalar(k)
      goal.current = { fromPos: camera.position.clone(), fromTarget: c.target.clone(), toPos: c.target.clone().add(offset), toTarget: c.target.clone(), t: 0 }
    }
    invalidate()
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
      minDistance={2.5}
      maxDistance={Math.max(24, span * 4)}
      minPolarAngle={0}
      maxPolarAngle={Math.PI / 2 - 0.03}
      autoRotate={autoRotate}
      autoRotateSpeed={0.7}
    />
  )
}
