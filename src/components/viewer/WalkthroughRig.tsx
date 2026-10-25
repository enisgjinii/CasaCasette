import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { levelsOf } from '@/domain/building/levels'
import { eyeY, moveWalker, spawnPoint, stairAvailable, climbStair, type Walker } from '@/domain/building/walkthrough'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { useViewerStore } from '@/store/viewerStore'
import { useWalkStore } from '@/store/walkStore'
import { resetWalkInput, walkInput } from './walkInput'

const SPEED = 1.6
const RUN = 3
const LOOK = 0.0022
const WALK_FOV = 70
const PITCH_LIMIT = Math.PI / 2 - 0.1

const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(t.tagName))

/**
 * First-person walkthrough (experimental). Collision and floor logic live in the domain layer;
 * this component only turns input into camera motion.
 */
export function WalkthroughRig({ config }: { config: CabinConfiguration }) {
  const { camera, gl, invalidate } = useThree()
  const configRef = useRef(config)
  configRef.current = config
  const walker = useRef<Walker | null>(null)
  const yaw = useRef(0)
  const pitch = useRef(0)
  const keys = useRef(new Set<string>())
  const eye = useRef<number | null>(null)
  const stairNonce = useWalkStore((s) => s.stairNonce)
  const lastNonce = useRef(stairNonce)
  const hint = useRef<string | null>(null)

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

  // Enter: spawn on the active floor with a wide field of view; exit restores the orbit camera.
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    const fov = cam.fov
    const activeId = levelsOf(configRef.current).activeFloorId
    walker.current = spawnPoint(configRef.current, activeId)
    cam.fov = WALK_FOV
    cam.updateProjectionMatrix()
    const w = walker.current
    if (w) {
      eye.current = eyeY(configRef.current, w.floorId)
      cam.position.set(w.x, eye.current, w.z)
      // Face the middle of the floor.
      yaw.current = Math.atan2(-(0 - w.x), -(0 - w.z))
    }
    pitch.current = 0
    publish()
    invalidate()
    return () => {
      cam.fov = fov
      cam.updateProjectionMatrix()
      cam.rotation.set(0, 0, 0)
      resetWalkInput()
      useWalkStore.getState().setStair(null)
      useWalkStore.getState().setFloorId(null)
      if (document.pointerLockElement === gl.domElement) document.exitPointerLock()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (stairNonce !== lastNonce.current) { lastNonce.current = stairNonce; takeStairs() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stairNonce])

  useEffect(() => {
    const el = gl.domElement
    let last: { x: number; y: number } | null = null
    const look = (dx: number, dy: number) => {
      yaw.current -= dx * LOOK
      pitch.current = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, pitch.current - dy * LOOK))
      invalidate()
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (typing(e.target)) return
      const k = e.key.toLowerCase()
      if (k === 'escape') { useViewerStore.getState().setWalkthrough(false); return }
      if (k === 'e') { takeStairs(); return }
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)) { keys.current.add(k); e.preventDefault(); invalidate() }
    }
    const onKeyUp = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase())
    const onDown = (e: PointerEvent) => {
      last = { x: e.clientX, y: e.clientY }
      if (e.pointerType === 'mouse') { try { void el.requestPointerLock?.() } catch { /* drag-look fallback below */ } }
    }
    const onMove = (e: PointerEvent) => {
      if (document.pointerLockElement === el) return look(e.movementX, e.movementY)
      if (!last || e.buttons === 0) return
      look(e.clientX - last.x, e.clientY - last.y)
      last = { x: e.clientX, y: e.clientY }
    }
    const onUp = () => { last = null }
    const onBlur = () => keys.current.clear()
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl])

  useFrame((_, dt) => {
    const w = walker.current
    if (!w) return
    const k = keys.current
    const forward = (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0) + walkInput.forward
    const strafe = (k.has('d') ? 1 : 0) - (k.has('a') ? 1 : 0) + walkInput.strafe
    const turn = (k.has('arrowleft') ? 1 : 0) - (k.has('arrowright') ? 1 : 0) + walkInput.turn
    if (turn) yaw.current += turn * 1.8 * dt
    const len = Math.hypot(forward, strafe)
    if (len > 0) {
      const speed = (k.has('shift') ? RUN : SPEED) * Math.min(dt, 0.05) / Math.max(1, len)
      const sin = Math.sin(yaw.current), cos = Math.cos(yaw.current)
      const next = moveWalker(configRef.current, w, (-sin * forward + cos * strafe) * speed, (-cos * forward - sin * strafe) * speed)
      if (next !== w) { walker.current = next; publish() }
    }
    const targetY = eyeY(configRef.current, walker.current!.floorId)
    const current = eye.current ?? targetY
    eye.current = Math.abs(targetY - current) < 0.005 ? targetY : current + (targetY - current) * Math.min(1, dt * 8)
    const p = walker.current!
    camera.position.set(p.x, eye.current, p.z)
    camera.rotation.set(pitch.current, yaw.current, 0, 'YXZ')
    if (len > 0 || turn || eye.current !== targetY || document.pointerLockElement) invalidate()
  })
  return null
}
