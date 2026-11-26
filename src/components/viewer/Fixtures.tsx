import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'

const porcelain = new THREE.MeshPhysicalMaterial({ color: '#f7f6f2', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08 })
const chrome = new THREE.MeshStandardMaterial({ color: '#d5d8da', roughness: 0.18, metalness: 1 })

const lathe = (points: [number, number][]) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 40)
const bowl = lathe([[0, 0], [0.11, 0], [0.095, 0.1], [0.1, 0.2], [0.17, 0.34], [0.185, 0.4], [0.15, 0.4], [0.12, 0.33], [0, 0.28]])
const pedestal = lathe([[0, 0], [0.11, 0], [0.085, 0.08], [0.07, 0.45], [0.095, 0.7], [0, 0.7]])
const basin = lathe([[0, 0.7], [0.09, 0.7], [0.24, 0.79], [0.25, 0.85], [0.215, 0.85], [0.17, 0.79], [0, 0.76]])
const seat = new THREE.TorusGeometry(0.15, 0.028, 12, 48)

/** Porcelain toilet with its cistern at the back (-z), inside a 0.40 × 0.70 m footprint. */
export function Toilet() {
  return (
    <group>
      <mesh geometry={bowl} material={porcelain} position={[0, 0, 0.1]} scale={[1, 1, 1.3]} castShadow receiveShadow />
      <mesh geometry={seat} material={porcelain} position={[0, 0.42, 0.1]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.08, 1.4, 0.55]} castShadow />
      <RoundedBox args={[0.24, 0.36, 0.2]} radius={0.04} position={[0, 0.18, -0.2]} material={porcelain} castShadow receiveShadow />
      <RoundedBox args={[0.38, 0.38, 0.17]} radius={0.03} position={[0, 0.58, -0.255]} material={porcelain} castShadow receiveShadow />
      <RoundedBox args={[0.4, 0.035, 0.19]} radius={0.012} position={[0, 0.787, -0.255]} material={porcelain} castShadow />
      <mesh material={chrome} position={[0, 0.81, -0.255]}>
        <cylinderGeometry args={[0.025, 0.025, 0.012, 24]} />
      </mesh>
    </group>
  )
}

/** Pedestal washbasin with a mixer tap at the back (-z), inside a 0.60 × 0.45 m footprint. */
export function Washbasin() {
  return (
    <group>
      <mesh geometry={pedestal} material={porcelain} position={[0, 0, -0.04]} castShadow receiveShadow />
      <mesh geometry={basin} material={porcelain} scale={[1.18, 1, 0.9]} castShadow receiveShadow />
      <mesh material={chrome} position={[0, 0.91, -0.19]} castShadow>
        <cylinderGeometry args={[0.016, 0.02, 0.12, 20]} />
      </mesh>
      <mesh material={chrome} position={[0, 0.96, -0.14]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.012, 0.012, 0.11, 16]} />
      </mesh>
    </group>
  )
}
