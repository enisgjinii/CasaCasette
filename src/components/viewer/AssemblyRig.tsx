import { useThree } from '@react-three/fiber'
import { gsap } from 'gsap'
import { useLayoutEffect } from 'react'
import * as THREE from 'three'
import type { AssemblyPart } from './assembly'

/** Visual height of one timber course while the walls rise. Presentation only. */
const COURSE_M = 0.12
const GLOW = '#9dc63b'

interface Tagged { object: THREE.Object3D; part: AssemblyPart }

/** A soft round dot, so dust puffs are not drawn as squares. */
function dotTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32)
    g.addColorStop(0, '#fff')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
  }
  return new THREE.CanvasTexture(canvas)
}

/** Temporary scene objects: the drawn site outline, the rising scan line and landing dust. */
function effects(box: THREE.Box3) {
  const size = box.getSize(new THREE.Vector3())
  const centre = box.getCenter(new THREE.Vector3())
  const w = size.x + 0.12
  const d = size.z + 0.12
  const corners = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2], [-w / 2, -d / 2]].map(([x, z]) => new THREE.Vector3(x, 0, z))
  const line = () => {
    const geometry = new THREE.BufferGeometry().setFromPoints(corners)
    const material = new THREE.LineBasicMaterial({ color: GLOW, transparent: true, opacity: 0, depthTest: false })
    const object = new THREE.Line(geometry, material)
    object.position.set(centre.x, 0.01, centre.z)
    object.renderOrder = 5
    return object
  }
  const outline = line()
  const scan = line()

  const texture = dotTexture()
  const puff = () => {
    const count = 90
    const seeds = Array.from({ length: count }, (_, i) => {
      const t = (i / count) * 4
      const side = Math.floor(t)
      const k = t - side
      const a = corners[side]!
      const b = corners[side + 1]!
      const x = a.x + (b.x - a.x) * k
      const z = a.z + (b.z - a.z) * k
      const out = new THREE.Vector2(x / w, z / d).normalize()
      return { x, z, out, reach: 0.25 + ((i * 37) % 17) / 30, rise: 0.08 + ((i * 53) % 13) / 45 }
    })
    const positions = new Float32Array(count * 3)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const material = new THREE.PointsMaterial({ map: texture, color: '#d8c7a6', size: 0.28, transparent: true, opacity: 0, depthWrite: false })
    const points = new THREE.Points(geometry, material)
    points.position.set(centre.x, 0, centre.z)
    points.frustumCulled = false
    const set = (k: number) => {
      seeds.forEach((s, i) => positions.set([s.x + s.out.x * s.reach * k, s.rise * Math.sin(k * Math.PI * 0.8), s.z + s.out.y * s.reach * k], i * 3))
      geometry.getAttribute('position').needsUpdate = true
      material.opacity = k > 0 && k < 1 ? 0.75 * (1 - k) : 0
    }
    set(0)
    return { points, set }
  }
  const floorDust = puff()
  const roofDust = puff()
  const objects = [outline, scan, floorDust.points, roofDust.points]
  return {
    outline, scan, floorDust, roofDust, objects, corners: corners.length,
    dispose() {
      objects.forEach((o) => {
        o.removeFromParent()
        o.geometry.dispose()
        ;(o.material as THREE.Material).dispose()
      })
      texture.dispose()
    },
  }
}

/**
 * Presentation-only build-up: the site is drawn, the floor unrolls, walls rise course by course,
 * joinery swings in and the roof lands while the user controls the camera.
 * Only wrapper transforms, visibility and a temporary clipping plane change; geometry is untouched.
 */
export function AssemblyRig({ onTimeline }: { onTimeline(timeline: gsap.core.Timeline | null): void }) {
  const scene = useThree((s) => s.scene)
  const gl = useThree((s) => s.gl)
  const invalidate = useThree((s) => s.invalidate)

  useLayoutEffect(() => {
    const parts: Tagged[] = []
    scene.traverseVisible((object) => {
      const part = object.userData.assemble as AssemblyPart | undefined
      if (part && object.children.length > 0) parts.push({ object, part })
    })
    const stageOf = (stage: number) => parts.filter((p) => p.part.stage === stage).sort((a, b) => a.part.order - b.part.order)
    const [floor, walls, openings, roof, extension, context] = [stageOf(0), stageOf(1), stageOf(2), stageOf(3), stageOf(4), stageOf(5)]
    if (!parts.length) return

    scene.updateMatrixWorld(true)
    const box = new THREE.Box3()
    walls.forEach(({ object }) => box.expandByObject(object))
    if (box.isEmpty()) parts.forEach(({ object }) => box.expandByObject(object))
    const fx = effects(box)
    scene.add(...fx.objects)

    // Walls are revealed by a rising plane. Their materials are shared, so everything is restored afterwards.
    const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)
    const clipped = new Map<THREE.Material, Pick<THREE.Material, 'clippingPlanes' | 'clipShadows'>>()
    walls.forEach(({ object }) => object.traverse((child) => {
      if (child instanceof THREE.Mesh) ([] as THREE.Material[]).concat(child.material).forEach((material) => {
        if (!clipped.has(material)) clipped.set(material, { clippingPlanes: material.clippingPlanes, clipShadows: material.clipShadows })
      })
    }))
    const clipping = gl.localClippingEnabled
    gl.localClippingEnabled = true
    // Materials are shared with the roof and joinery, so the clip exists only while the walls are rising.
    let clipOn = false
    const setClip = (on: boolean) => {
      if (on === clipOn) return
      clipOn = on
      clipped.forEach((original, material) => {
        if (on) { material.clippingPlanes = [...(original.clippingPlanes ?? []), plane]; material.clipShadows = true }
        else Object.assign(material, original)
        material.needsUpdate = true
      })
    }
    setClip(walls.length > 0)

    const originalTransforms = parts.map(({ object }) => ({ object, position: object.position.clone(), quaternion: object.quaternion.clone(), scale: object.scale.clone() }))
    parts.forEach(({ object }) => { object.visible = false })
    scene.userData.assembling = true
    const timeline = gsap.timeline({
      paused: true, onUpdate: invalidate,
    })
    const show = (object: THREE.Object3D, at: number) => timeline.set(object, { visible: true }, at)

    // 1. Draw the site, then unroll the floor outwards.
    timeline.addLabel('base', 0)
    const drawn = { points: 0 }
    fx.outline.geometry.setDrawRange(0, 0)
    ;(fx.outline.material as THREE.LineBasicMaterial).opacity = 1
    timeline.to(drawn, { points: fx.corners, duration: 0.7, ease: 'power1.inOut', onUpdate: () => fx.outline.geometry.setDrawRange(0, Math.ceil(drawn.points)) }, 0)
    floor.forEach(({ object }) => {
      show(object, 0.55)
      timeline.fromTo(object.scale, { x: 0.02, z: 0.6 }, { x: 1, z: 1, duration: 0.8, ease: 'expo.out', immediateRender: false }, 0.55)
    })
    const dust = (puff: { set(k: number): void }, at: number) => {
      const state = { k: 0 }
      timeline.to(state, { k: 1, duration: 1, ease: 'power2.out', onUpdate: () => puff.set(state.k) }, at)
    }
    dust(fx.floorDust, 0.95)
    timeline.to(fx.outline.material, { opacity: 0, duration: 0.5 }, 1.2)

    // 2. Walls rise one course at a time behind a glowing level line.
    const wallsAt = 1.35
    const top = box.isEmpty() ? 2.5 : box.max.y + 0.05
    const courses = Math.max(1, Math.ceil(top / COURSE_M))
    const wallsFor = walls.length ? 2.4 : 0
    if (walls.length) timeline.addLabel('walls', wallsAt)
    walls.forEach(({ object }) => show(object, wallsAt))
    const level = { y: 0 }
    if (walls.length) timeline.to(level, {
      y: courses, duration: wallsFor, ease: 'sine.inOut',
      onUpdate: () => {
        setClip(level.y < courses)
        const whole = Math.floor(level.y)
        // Each course snaps up quickly, then rests, so the stacking is readable.
        const y = Math.min(top, (whole + Math.min(1, (level.y - whole) * 2.2)) * COURSE_M)
        plane.constant = y
        fx.scan.position.y = y
        ;(fx.scan.material as THREE.LineBasicMaterial).opacity = level.y < courses ? 0.95 : 0
      },
    }, wallsAt)

    // 3. Doors and windows swing in from outside and click into their openings.
    let at = wallsAt + wallsFor * 0.82
    if (openings.length) timeline.addLabel('openings', at)
    openings.forEach(({ object, part }) => {
      const [x, y, z] = part.from
      show(object, at)
      timeline.fromTo(object.position, { x, y: y + 0.35, z: z * 0.7 }, { x: 0, y: 0, z: 0, duration: 0.85, ease: 'back.out(1.7)', immediateRender: false }, at)
      timeline.fromTo(object.rotation, { y: 0.28 }, { y: 0, duration: 0.95, ease: 'elastic.out(1, 0.55)', immediateRender: false }, at)
      at += 0.2
    })
    at += openings.length ? 0.55 : 0

    // 4. The roof comes down, lands with weight and settles.
    if (roof.length) timeline.addLabel('roof', at)
    roof.forEach(({ object, part }, i) => {
      const start = at + i * 0.14
      const [x, y, z] = part.from
      show(object, start)
      timeline.fromTo(object.position, { x, y: y * 0.8, z }, { x: 0, y: 0, z: 0, duration: 0.75, ease: 'power3.in', immediateRender: false }, start)
      timeline.to(object.position, { y: 0.07, duration: 0.14, ease: 'power2.out' }, start + 0.75)
      timeline.to(object.position, { y: 0, duration: 0.35, ease: 'bounce.out' }, start + 0.89)
    })
    if (roof.length) dust(fx.roofDust, at + 0.75)
    at = timeline.duration()
    if (extension.length) timeline.addLabel('extension', at)
    extension.forEach(({ object, part }) => {
      const [x, y, z] = part.from
      show(object, at)
      timeline.fromTo(object.position, { x, y, z }, { x: 0, y: 0, z: 0, duration: 0.7, ease: 'power2.out', immediateRender: false }, at)
    })
    if (context.length) {
      const finish = timeline.duration()
      timeline.addLabel('context', finish)
      context.forEach(({ object }) => show(object, finish))
      timeline.to({}, { duration: 0.35 }, finish)
    }
    onTimeline(timeline)
    timeline.play()
    invalidate()

    return () => {
      timeline.kill()
      onTimeline(null)
      clipped.forEach((original, material) => { Object.assign(material, original) })
      gl.localClippingEnabled = clipping
      fx.dispose()
      scene.userData.assembling = false
      originalTransforms.forEach(({ object, position, quaternion, scale }) => {
        object.visible = true
        object.position.copy(position)
        object.quaternion.copy(quaternion)
        object.scale.copy(scale)
      })
      invalidate()
    }
  }, [scene, gl, invalidate, onTimeline])

  return null
}
