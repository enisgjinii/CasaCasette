import { useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { wallThicknessM } from '@/domain/geometry/walls'

/** Pine bark from Poly Haven (CC0), see public/models/README.md. */
const BARK_URL = '/models/textures/firewood-bark.jpg'
const LOG_RADIUS_M = 0.065
/** Share of the wall height the stack reaches. */
const FILL = 0.78

/** Deterministic 0..1 noise, so the stack looks the same on every render. */
const noise = (n: number) => {
  const v = Math.sin(n * 12.9898) * 43758.5453
  return v - Math.floor(v)
}

/** Sawn log end: pale wood with growth rings. */
function ringTexture(): THREE.Texture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#d9b27c'
    ctx.fillRect(0, 0, 128, 128)
    ctx.strokeStyle = '#a9783f'
    for (let r = 6; r < 60; r += 7) {
      ctx.lineWidth = 1 + noise(r) * 2
      ctx.beginPath()
      ctx.arc(60, 68, r, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.strokeStyle = '#5b3d22'
    ctx.lineWidth = 7
    ctx.beginPath()
    ctx.arc(64, 64, 62, 0, Math.PI * 2)
    ctx.stroke()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/** Decorative stacked logs inside an open woodshed. Not part of the configuration or the estimate. */
export function Firewood({ config }: { config: CabinConfiguration }) {
  const invalidate = useThree((s) => s.invalidate)
  const ref = useRef<THREE.InstancedMesh>(null)
  const { widthM: W, depthM: D, wallHeightM: H } = config.dimensions
  const t = wallThicknessM(config)

  const logs = useMemo(() => {
    const out: THREE.Matrix4[] = []
    const r = LOG_RADIUS_M
    const half = W / 2 - t - 0.02
    const length = Math.max(0.2, D - 2 * t - 0.12)
    const step = r * 1.94
    const rows = Math.floor((H * FILL) / (step * 0.88))
    const dummy = new THREE.Object3D()
    for (let row = 0, n = 1; row < rows; row++) {
      for (let x = -half + r + (row % 2) * r; x <= half - r; x += step, n++) {
        const size = 0.8 + noise(n) * 0.24
        dummy.position.set(x, r + row * step * 0.88, 0.02 + (noise(n + 0.3) - 0.5) * 0.08)
        // Cylinders are built upright: lay them front to back, each turned a little differently.
        dummy.rotation.set(Math.PI / 2, noise(n + 0.6) * Math.PI * 2, 0)
        dummy.scale.set(size, length * (0.92 + noise(n + 0.9) * 0.08), size)
        dummy.updateMatrix()
        out.push(dummy.matrix.clone())
      }
    }
    return out
  }, [W, D, H, t])

  const { geometry, materials } = useMemo(() => {
    const bark = new THREE.MeshStandardMaterial({ color: '#8a6a4c', roughness: 0.95 })
    new THREE.TextureLoader().load(BARK_URL, (map) => {
      map.colorSpace = THREE.SRGBColorSpace
      bark.map = map
      bark.color.set('#ffffff')
      bark.needsUpdate = true
      invalidate()
    })
    const end = new THREE.MeshStandardMaterial({ map: ringTexture(), roughness: 0.85 })
    // Few sides, so the logs read as split firewood. Groups: side, top end, bottom end.
    return { geometry: new THREE.CylinderGeometry(LOG_RADIUS_M, LOG_RADIUS_M, 1, 7), materials: [bark, end, end] }
  }, [invalidate])

  useEffect(() => () => {
    geometry.dispose()
    for (const m of new Set(materials)) { m.map?.dispose(); m.dispose() }
  }, [geometry, materials])

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    logs.forEach((matrix, i) => mesh.setMatrixAt(i, matrix))
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
    invalidate()
  }, [logs, invalidate])

  return <instancedMesh key={logs.length} ref={ref} args={[geometry, materials, logs.length]} castShadow receiveShadow raycast={() => null} />
}
