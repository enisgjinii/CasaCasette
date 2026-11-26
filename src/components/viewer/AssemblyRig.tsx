import { useThree } from '@react-three/fiber'
import { gsap } from 'gsap'
import { useEffect, useLayoutEffect, useRef } from 'react'
import type { Object3D } from 'three'
import { ASSEMBLY_STAGES, type AssemblyPart } from './assembly'

const STAGE_GAP_S = 0.15
const PART_GAP_S = 0.22
const PART_DURATION_S = 0.85

/**
 * Presentation-only build-up: flies every tagged group into place, stage by stage.
 * Only wrapper-group offsets and visibility change; cabin geometry is untouched.
 */
export function AssemblyRig({ replay, onStage }: { replay: number; onStage?(stage: number): void }) {
  const scene = useThree((s) => s.scene)
  const invalidate = useThree((s) => s.invalidate)
  const notify = useRef(onStage)
  useEffect(() => { notify.current = onStage }, [onStage])

  useLayoutEffect(() => {
    const parts: { object: Object3D; part: AssemblyPart }[] = []
    scene.traverse((object) => {
      const part = object.userData.assemble as AssemblyPart | undefined
      if (part) parts.push({ object, part })
    })
    scene.userData.assembling = true
    const timeline = gsap.timeline({ delay: 0.35, onUpdate: () => invalidate(), onComplete: () => { scene.userData.assembling = false; invalidate() } })
    let at = 0
    for (let stage = 0; stage < ASSEMBLY_STAGES; stage++) {
      const group = parts.filter((p) => p.part.stage === stage).sort((a, b) => a.part.order - b.part.order)
      if (!group.length) continue
      timeline.call(() => notify.current?.(stage), [], at)
      group.forEach(({ object, part }, i) => {
        const start = at + i * PART_GAP_S
        const [x, y, z] = part.from
        object.visible = false
        object.position.set(x, y, z)
        timeline.set(object, { visible: true }, start)
        timeline.to(object.position, { x: 0, y: 0, z: 0, duration: PART_DURATION_S, ease: 'back.out(1.15)' }, start)
      })
      at += (group.length - 1) * PART_GAP_S + PART_DURATION_S + STAGE_GAP_S
    }
    timeline.call(() => notify.current?.(ASSEMBLY_STAGES), [], at)
    invalidate()
    return () => {
      timeline.kill()
      scene.userData.assembling = false
      parts.forEach(({ object }) => {
        object.visible = true
        object.position.set(0, 0, 0)
      })
    }
  }, [scene, invalidate, replay])

  return null
}
