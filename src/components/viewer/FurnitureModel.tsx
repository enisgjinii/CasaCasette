import { useGLTF } from '@react-three/drei'
import { Component, Suspense, useMemo, type ReactNode } from 'react'
import * as THREE from 'three'
import { furnitureModelUrl } from '@/domain/furniture/models'
import type { FurnitureDefinition } from '@/domain/furniture/catalog'

/** A missing or broken file shows the placeholder block instead of taking the viewer down. */
class Fallback extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

function Loaded({ url, def }: { url: string; def: FurnitureDefinition }) {
  const { scene } = useGLTF(url, false, false)
  const model = useMemo(() => {
    const object = scene.clone(true)
    object.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) child.castShadow = child.receiveShadow = true
    })
    const raw = new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3())
    // Turn the model when its long side runs the other way from the catalogue footprint.
    const turn = Math.abs(raw.x - raw.z) > 0.15 && Math.abs(def.widthM - def.depthM) > 0.15 && (raw.x > raw.z) !== (def.widthM > def.depthM)
    object.rotation.y = turn ? Math.PI / 2 : 0
    const box = new THREE.Box3().setFromObject(object)
    const size = box.getSize(new THREE.Vector3())
    const centre = box.getCenter(new THREE.Vector3())
    // Uniform scale, so proportions stay true and the item never exceeds its plan footprint.
    const scale = Math.min(def.widthM / size.x, def.depthM / size.z, def.heightM / size.y)
    object.position.set(-centre.x, -box.min.y, -centre.z)
    const holder = new THREE.Group()
    holder.add(object)
    holder.scale.setScalar(scale)
    return holder
  }, [scene, def])
  return <primitive object={model} />
}

/** Real model for a furniture kind, standing on the floor at the local origin. */
export function FurnitureModel({ def, fallback }: { def: FurnitureDefinition; fallback: ReactNode }) {
  const url = furnitureModelUrl(def.kind)
  if (!url) return fallback
  return (
    <Fallback key={url} fallback={fallback}>
      <Suspense fallback={fallback}>
        <Loaded url={url} def={def} />
      </Suspense>
    </Fallback>
  )
}
