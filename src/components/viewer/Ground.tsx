import { useEffect, useMemo } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { notifyTexture } from './textures'

/** Just under the floor boards, whose top is at y = 0, so the cabin sits on the lawn. */
export const GROUND_Y = -0.032
const RADIUS_M = 11
const TILE_M = 1.8

/** Opaque at the centre, fading to nothing, so the lawn has no visible edge against the page. */
function fadeTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const g = ctx.createRadialGradient(128, 128, 40, 128, 128, 128)
    g.addColorStop(0, '#fff')
    g.addColorStop(1, '#000')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 256, 256)
  }
  return new THREE.CanvasTexture(canvas)
}

export function Ground({ studio = false, onClick }: { studio?: boolean; onClick?(event: ThreeEvent<MouseEvent>): void }) {
  const material = useMemo(() => {
    if (studio) return new THREE.MeshStandardMaterial({
      color: '#cfcfca', alphaMap: fadeTexture(), transparent: true, depthWrite: false, roughness: 0.92,
    })
    const load = (name: string, color: boolean) => {
      const t = new THREE.TextureLoader().load(`/textures/ground/leafy_grass_${name}.jpg`, notifyTexture)
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.repeat.setScalar((2 * RADIUS_M) / TILE_M)
      t.anisotropy = 8
      if (color) t.colorSpace = THREE.SRGBColorSpace
      return t
    }
    return new THREE.MeshStandardMaterial({
      map: load('diff', true), normalMap: load('nor_gl', false), alphaMap: fadeTexture(),
      color: '#e4e8e1', normalScale: new THREE.Vector2(0.32, 0.32),
      transparent: true, depthWrite: false, roughness: 0.98,
    })
  }, [studio])
  useEffect(() => () => {
    material.map?.dispose()
    material.normalMap?.dispose()
    material.alphaMap?.dispose()
    material.dispose()
  }, [material])
  return (
    <mesh position={[0, GROUND_Y, 0]} rotation={[-Math.PI / 2, 0, 0]} material={material} renderOrder={-1} receiveShadow onClick={onClick}>
      <circleGeometry args={[RADIUS_M, 64]} />
    </mesh>
  )
}
