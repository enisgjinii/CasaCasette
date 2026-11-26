import { useGLTF } from '@react-three/drei'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

export interface Spot { x: number; y?: number; z: number; size: number; turn: number; stretch?: [number, number, number] }

const url = (name: string) => `/scenery/${name}.glb`

/** One mesh of a variant, with its transform relative to the variant's footing. */
interface Part { geometry: THREE.BufferGeometry; material: THREE.Material; local: THREE.Matrix4 }

/** Each Poly Haven file holds several variants side by side; centre each on its own base. */
function variantsOf(scene: THREE.Object3D): Part[][] {
  scene.updateMatrixWorld(true)
  return scene.children.map((child) => {
    const box = new THREE.Box3().setFromObject(child)
    const centre = box.getCenter(new THREE.Vector3())
    const toBase = new THREE.Matrix4().makeTranslation(-centre.x, -box.min.y, -centre.z)
    const parts: Part[] = []
    child.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      const material = object.material as THREE.MeshStandardMaterial
      // Cut-out foliage must not be blended, or leaves sort wrongly and cast square shadows.
      if (material.transparent || material.alphaTest > 0) {
        material.transparent = false
        material.depthWrite = true
        material.alphaTest = 0.45
        material.side = THREE.DoubleSide
      }
      parts.push({ geometry: object.geometry as THREE.BufferGeometry, material, local: toBase.clone().multiply(object.matrixWorld) })
    })
    return parts
  }).filter((parts) => parts.length > 0)
}

function Instances({ part, spots, shadow }: { part: Part; spots: Spot[]; shadow: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  useEffect(() => {
    const target = mesh.current
    if (!target) return
    const dummy = new THREE.Object3D()
    spots.forEach((spot, i) => {
      dummy.position.set(spot.x, spot.y ?? -0.06, spot.z)
      dummy.rotation.set(0, spot.turn, 0)
      dummy.scale.set(...(spot.stretch ?? [1, 1, 1])).multiplyScalar(spot.size)
      dummy.updateMatrix()
      target.setMatrixAt(i, dummy.matrix.clone().multiply(part.local))
    })
    target.instanceMatrix.needsUpdate = true
    target.computeBoundingSphere()
  }, [part, spots])
  return <instancedMesh ref={mesh} args={[part.geometry, part.material, spots.length]} castShadow={shadow} receiveShadow />
}

/** Places a downloaded model at many spots, cycling through its variants. */
export function Scatter({ name, spots, shadow = true }: { name: string; spots: Spot[]; shadow?: boolean }) {
  const { scene } = useGLTF(url(name))
  const groups = useMemo(() => {
    const variants = variantsOf(scene)
    return variants.map((parts, v) => ({ parts, spots: spots.filter((_, i) => i % variants.length === v) }))
  }, [scene, spots])
  return (
    <>
      {groups.flatMap((group, v) => group.spots.length === 0 ? [] : group.parts.map((part, p) => (
        <Instances key={`${v}-${p}`} part={part} spots={group.spots} shadow={shadow} />
      )))}
    </>
  )
}
