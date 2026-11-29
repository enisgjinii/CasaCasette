import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useRef } from 'react'
import { MathUtils, Vector3, type Object3D } from 'three'
import { useMotion } from '@/hooks/useMotion'
import type { AssemblyPart } from './assembly'

function offsetFor(part: AssemblyPart) {
  if (part.stage === 1) return new Vector3(0, 0.18, part.order < 4 ? 0.24 : 0)
  if (part.stage === 2) return new Vector3(0, 0.18, 0.63)
  if (part.stage === 3) return new Vector3(0, 1.05, 0)
  if (part.stage === 4) return new Vector3(0, 0.42, 0.45)
  return new Vector3()
}

export function ExplosionRig({ amount }: { amount: number }) {
  const motion = useMotion()
  const invalidate = useThree((state) => state.invalidate)
  const parts = useRef(new Map<Object3D, { rest: Vector3; offset: Vector3 }>())
  const current = useRef(0)

  useLayoutEffect(() => {
    const tracked = parts.current
    return () => {
      tracked.forEach(({ rest }, object) => object.position.copy(rest))
      tracked.clear()
      invalidate()
    }
  }, [invalidate])
  useLayoutEffect(() => { invalidate() }, [amount, motion, invalidate])

  useFrame(({ scene }, dt) => {
    const target = amount / 100
    const next = motion ? MathUtils.damp(current.current, target, 10, dt) : target
    current.current = Math.abs(next - target) < 0.001 ? target : next
    if (current.current === 0 && !parts.current.size) return
    scene.traverse((object) => {
      const part = object.userData.assemble as AssemblyPart | undefined
      if (!part) return
      let tracked = parts.current.get(object)
      if (!tracked) {
        tracked = { rest: object.position.clone(), offset: offsetFor(part) }
        parts.current.set(object, tracked)
      }
      object.position.copy(tracked.rest).addScaledVector(tracked.offset, current.current)
    })
    for (const object of parts.current.keys()) if (!object.parent) parts.current.delete(object)
    if (current.current !== target) invalidate()
    if (current.current === 0) parts.current.clear()
  })
  return null
}
