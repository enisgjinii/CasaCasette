import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { levelsOf } from '@/domain/building/levels'
import { eyeY, isWalkable, moveWalker, spawnPoint, stairAvailable, climbStair, type Walker } from '@/domain/building/walkthrough'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { useViewerStore } from '@/store/viewerStore'
import { useWalkStore } from '@/store/walkStore'
import { resetWalkInput, walkInput } from './walkInput'

const SPEED = 1.5
const RUN = 2.6
const LOOK = 0.0036
const WALK_FOV = 72
const STAND_FOV = 76
const FOV_RANGE = [42, 88] as const
const PITCH_LIMIT = 1.2
/** Longest step a single frame may take; the first frame after an idle pause reports a huge delta. */
const MAX_DT = 1 / 30

const KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']
const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(t.tagName))
const clampFov = (v: number) => Math.min(FOV_RANGE[1], Math.max(FOV_RANGE[0], v))

/**
 * First person inside the cabin. Standing (`still`) is the interior view: look around from just
 * inside the front wall. Otherwise it is the walkthrough (experimental). Collision and floor logic
 * live in the domain layer; this only turns input into camera motion.
 */
export function WalkthroughRig({ config, still = false }: { config: CabinConfiguration; still?: boolean }) {
  const { camera, gl, invalidate } = useThree()
  const configRef = useRef(config)
  configRef.current = config
  const walker = useRef<Walker | null>(null)
  const yaw = useRef(0)
  const pitch = useRef(0)
  /** Where the visitor is heading to look; the camera eases towards it. */
  const aim = useRef({ yaw: 0, pitch: 0, fov: still ? STAND_FOV : WALK_FOV })
  const velocity = useRef({ forward: 0, strafe: 0 })
  const keys = useRef(new Set<string>())
  const eye = useRef<number | null>(null)
  const stairNonce = useWalkStore((s) => s.stairNonce)
  const lastNonce = useRef(stairNonce)
  const hint = useRef<string | null>(null)
  const zoom = useViewerStore((s) => s.zoom)
  const lastZoom = useRef(zoom.nonce)

  const publish = () => {
    const w = walker.current
    if (!w) return
    const found = stairAvailable(configRef.current, w)?.direction ?? null
    if (found !== hint.current) { hint.current = found; useWalkStore.getState().setStair(found) }
    useWalkStore.getState().setFloorId(w.floorId)
  }

  const takeStairs = () => {
    const w = walker.current
    const next = w && climbStair(configRef.current, w)
    if (next) { walker.current = next; publish(); invalidate() }
  }

  /** Starts on the active floor; standing views begin just inside the front wall, facing the back. */
  const place = () => {
    const floorId = levelsOf(configRef.current).activeFloorId
    const free = spawnPoint(configRef.current, floorId)
    if (!still) return free
    const floor = levelsOf(configRef.current).floors.find((f) => f.id === floorId)
    if (!floor) return free
    const z = Math.max(0, floor.dimensions.depthM / 2 - floor.wallThicknessMm / 1000 - 0.28)
    return isWalkable(configRef.current, floorId, 0, z) ? { floorId, x: 0, z } : free
  }

  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    const fov = cam.fov
    walker.current = place()
    const w = walker.current
    if (w) {
      eye.current = eyeY(configRef.current, w.floorId)
      cam.position.set(w.x, eye.current, w.z)
    }
    aim.current = { yaw: 0, pitch: still ? -0.12 : -0.05, fov: still ? STAND_FOV : WALK_FOV }
    yaw.current = 0
    pitch.current = aim.current.pitch
    cam.rotation.set(pitch.current, 0, 0, 'YXZ')
    cam.fov = aim.current.fov
    cam.updateProjectionMatrix()
    publish()
    invalidate()
    return () => {
      cam.fov = fov
      cam.updateProjectionMatrix()
      cam.rotation.set(0, 0, 0, 'XYZ')
      gl.domElement.style.cursor = ''
      resetWalkInput()
      useWalkStore.getState().setStair(null)
      useWalkStore.getState().setFloorId(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The cabin was edited: never leave the visitor inside a wall or at the old eye height.
  useEffect(() => {
    const w = walker.current
    if (still || !w || !isWalkable(config, w.floorId, w.x, w.z)) walker.current = place()
    publish()
    invalidate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config])

  // Toolbar zoom buttons widen or narrow the lens instead of moving through walls.
  useEffect(() => {
    if (zoom.nonce === lastZoom.current) return
    lastZoom.current = zoom.nonce
    aim.current.fov = zoom.kind === 'fit' ? (still ? STAND_FOV : WALK_FOV) : clampFov(aim.current.fov + (zoom.kind === 'in' ? -10 : 10))
    invalidate()
  }, [zoom, still, invalidate])

  useEffect(() => {
    if (stairNonce !== lastNonce.current) { lastNonce.current = stairNonce; takeStairs() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stairNonce])

  useEffect(() => {
    const el = gl.domElement
    let last: { id: number; x: number; y: number } | null = null
    el.style.cursor = 'grab'
    const onKeyDown = (e: KeyboardEvent) => {
      if (typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.code === 'Escape') {
        const viewer = useViewerStore.getState()
        if (still) viewer.setView('iso')
        else viewer.setWalkthrough(false)
        return
      }
      if (e.code === 'KeyE' && !still) { takeStairs(); return }
      if (KEYS.includes(e.code)) { keys.current.add(e.code); e.preventDefault(); invalidate() }
    }
    const onKeyUp = (e: KeyboardEvent) => { keys.current.delete(e.code); invalidate() }
    const onBlur = () => { keys.current.clear(); resetWalkInput(); last = null }
    // Drag the room to look around, as in a panorama. The pointer is never locked or hidden.
    const onDown = (e: PointerEvent) => {
      last = { id: e.pointerId, x: e.clientX, y: e.clientY }
      el.setPointerCapture(e.pointerId)
      el.style.cursor = 'grabbing'
    }
    const onMove = (e: PointerEvent) => {
      if (!last || e.pointerId !== last.id) return
      const k = LOOK * (aim.current.fov / WALK_FOV)
      aim.current.yaw += (e.clientX - last.x) * k
      aim.current.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, aim.current.pitch + (e.clientY - last.y) * k))
      last = { id: e.pointerId, x: e.clientX, y: e.clientY }
      invalidate()
    }
    const onUp = (e: PointerEvent) => {
      if (last && e.pointerId !== last.id) return
      last = null
      el.style.cursor = 'grab'
    }
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      aim.current.fov = clampFov(aim.current.fov + Math.sign(e.deltaY) * Math.min(6, Math.abs(e.deltaY) * 0.05))
      invalidate()
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointercancel', onUp)
    el.addEventListener('wheel', onWheel, { passive: false })
    // The on-screen pad only changes a shared value, so wake the demand-driven renderer while it is held.
    const pad = window.setInterval(() => { if (walkInput.forward || walkInput.strafe || walkInput.turn) invalidate() }, 50)
    return () => {
      window.clearInterval(pad)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onUp)
      el.removeEventListener('wheel', onWheel)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, still])

  useFrame((state, delta) => {
    const w = walker.current
    if (!w) return
    const dt = Math.min(delta, MAX_DT)
    const cam = state.camera as THREE.PerspectiveCamera
    const k = keys.current
    const down = (...codes: string[]) => (codes.some((c) => k.has(c)) ? 1 : 0)
    let forward = down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown') + walkInput.forward
    let strafe = down('KeyD') - down('KeyA') + walkInput.strafe
    const turn = down('ArrowLeft') - down('ArrowRight') + walkInput.turn
    aim.current.yaw += turn * 1.9 * dt
    const scale = (down('ShiftLeft', 'ShiftRight') ? RUN : SPEED) / Math.max(1, Math.hypot(forward, strafe))
    forward = still ? 0 : forward * scale
    strafe = still ? 0 : strafe * scale

    // Ease in and out of every motion so steps and turns never jerk.
    const v = velocity.current
    v.forward = THREE.MathUtils.damp(v.forward, forward, 10, dt)
    v.strafe = THREE.MathUtils.damp(v.strafe, strafe, 10, dt)
    if (!forward && Math.abs(v.forward) < 0.02) v.forward = 0
    if (!strafe && Math.abs(v.strafe) < 0.02) v.strafe = 0
    yaw.current = THREE.MathUtils.damp(yaw.current, aim.current.yaw, 18, dt)
    pitch.current = THREE.MathUtils.damp(pitch.current, aim.current.pitch, 18, dt)

    if (v.forward || v.strafe) {
      const sin = Math.sin(yaw.current), cos = Math.cos(yaw.current)
      const next = moveWalker(configRef.current, w, (-sin * v.forward + cos * v.strafe) * dt, (-cos * v.forward - sin * v.strafe) * dt)
      if (next !== w) { walker.current = next; publish() }
    }
    const targetY = eyeY(configRef.current, walker.current!.floorId)
    eye.current = THREE.MathUtils.damp(eye.current ?? targetY, targetY, 8, dt)
    const p = walker.current!
    cam.position.set(p.x, eye.current, p.z)
    cam.rotation.set(pitch.current, yaw.current, 0, 'YXZ')
    const zooming = Math.abs(cam.fov - aim.current.fov) > 0.05
    if (zooming) {
      cam.fov = THREE.MathUtils.damp(cam.fov, aim.current.fov, 12, dt)
      cam.updateProjectionMatrix()
    }
    const settling = Math.abs(yaw.current - aim.current.yaw) > 0.0005 || Math.abs(pitch.current - aim.current.pitch) > 0.0005 || Math.abs(eye.current - targetY) > 0.005
    if (forward || strafe || turn || v.forward || v.strafe || settling || zooming) invalidate()
  })
  return null
}
