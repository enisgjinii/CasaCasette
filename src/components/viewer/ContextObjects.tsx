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
  // No Draco (it would fetch a decoder from a CDN); meshopt's decoder is bundled.
  const { scene } = useGLTF(`/models/contextual/${item.asset}.glb`, false, true)
  const model = useMemo(() => {
    const object = scene.clone(true)
    object.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) child.castShadow = child.receiveShadow = true
    })
    const box = new THREE.Box3().setFromObject(object)
    const size = box.getSize(new THREE.Vector3())
    const centre = box.getCenter(new THREE.Vector3())
    object.position.sub(new THREE.Vector3(centre.x, box.min.y, centre.z))
    const holder = new THREE.Group()
    holder.add(object)
    // One uniform factor to the real length, so proportions are never distorted.
    holder.scale.setScalar(CONTEXT_ASSETS[item.asset].lengthM / Math.max(size.x, size.z))
    return holder
  }, [scene, item.asset])
  return <group position={[item.x, GROUND_Y, item.z]} rotation={[0, item.rotationY, 0]}>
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
