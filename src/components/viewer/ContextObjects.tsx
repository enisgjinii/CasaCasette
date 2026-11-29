import { useGLTF } from '@react-three/drei'
import { Component, Suspense, useMemo, type ReactNode } from 'react'
import * as THREE from 'three'
import { CONTEXT_ASSETS, type ContextPlacement } from '@/domain/context/context'
import { GROUND_Y } from './Ground'

/** A missing or broken file leaves the object out; the cabin keeps rendering. */
class Optional extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

function Model({ item }: { item: ContextPlacement }) {
  const asset = CONTEXT_ASSETS[item.asset]
  // No Draco (it would fetch a decoder from a CDN); meshopt's decoder is bundled.
  const { scene } = useGLTF(asset.path, false, true)
  const model = useMemo(() => {
    const object = scene.clone(true)
    object.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) child.castShadow = child.receiveShadow = true
    })
    const { min, max } = asset.bounds
    object.position.set(-(min[0]! + max[0]!) / 2, -min[1]!, -(min[2]! + max[2]!) / 2)
    const holder = new THREE.Group()
    holder.add(object)
    holder.scale.setScalar(asset.scale)
    return holder
  }, [scene, asset])
  return <group name={`context:${item.asset}`} position={[item.x, item.surface === 'floor' ? 0 : GROUND_Y, item.z]} rotation={[0, item.rotationY, 0]} dispose={null}>
    <primitive object={model} />
  </group>
}

export function ContextObjects({ items }: { items: ContextPlacement[] }) {
  return <>{items.map((item, i) => (
    <Optional key={`${item.asset}:${i}`}>
      <Suspense fallback={null}><Model item={item} /></Suspense>
    </Optional>
  ))}</>
}
