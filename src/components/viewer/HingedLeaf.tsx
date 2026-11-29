import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { MathUtils, type Group } from 'three'
import { useMotion } from '@/hooks/useMotion'

export function HingedLeaf({ x, z, radians, name, children }: {
  x: number
  z: number
  radians: number
  name?: string
  children: ReactNode
}) {
  const leaf = useRef<Group>(null)
  const initial = useRef(radians)
  const motion = useMotion()
  const invalidate = useThree((state) => state.invalidate)
  useLayoutEffect(() => {
    if (!motion && leaf.current) leaf.current.rotation.y = radians
    invalidate()
  }, [motion, radians, invalidate])
  useFrame((_, dt) => {
    if (!motion || !leaf.current || leaf.current.rotation.y === radians) return
    const next = MathUtils.damp(leaf.current.rotation.y, radians, 11, dt)
    const done = Math.abs(radians - next) < 0.001
    leaf.current.rotation.y = done ? radians : next
    if (!done) invalidate()
  })
  return <group name={name} ref={leaf} position={[x, 0, z]} rotation={[0, initial.current, 0]}>
    <group position={[-x, 0, -z]}>{children}</group>
  </group>
}
