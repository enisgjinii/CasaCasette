import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { CabinConfiguration, RoofCovering } from '@/domain/cabin/types'
import { ROOF_LIMITS } from '@/data/limits'
import { frontRoofOverhang, rearRoofOverhang, type RoofSlab } from '@/domain/geometry/roofs'
import { roofHeightAt } from '@/domain/geometry/walls'
import { buildHipCapGeometry } from './buildGeometry'
import { fasciaMaterial } from './materials'

const COVERING_COLOR: Record<RoofCovering, string> = {
  timber: '#c4ab8a', 'shingles-red': '#764842', 'shingles-green': '#4e5d4a', 'steel-moro': '#54423a',
}

const unitBox = new THREE.BoxGeometry(1, 1, 1)

/** Unit shingle tab with its lower corners clipped; neighbouring tabs leave the diamond-shaped shadows. */
const shingleTab = (() => {
  const shape = new THREE.Shape()
  shape.moveTo(-0.5, -0.5)
  shape.lineTo(0.5, -0.5)
  shape.lineTo(0.5, 0.12)
  shape.lineTo(0.3, 0.5)
  shape.lineTo(-0.3, 0.5)
  shape.lineTo(-0.5, 0.12)
  shape.closePath()
  return new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 0.5, 0)
})()

const underlay = new THREE.MeshStandardMaterial({ color: '#2a1a17', roughness: 1 })

/** Long, faint grain lines running along the board (texture v direction). */
let grain: THREE.CanvasTexture | null = null
function grainTexture() {
  if (grain) return grain
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, 128, 512)
    for (let i = 0; i < 70; i++) {
      const x = (i * 37.7) % 128
      ctx.strokeStyle = `rgba(120,78,40,${0.08 + (i % 5) * 0.04})`
      ctx.lineWidth = 0.6 + (i % 3) * 0.6
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.bezierCurveTo(x + 5, 170, x - 5, 340, x + 1, 512)
      ctx.stroke()
    }
  }
  grain = new THREE.CanvasTexture(canvas)
  grain.colorSpace = THREE.SRGBColorSpace
  grain.anisotropy = 8
  return grain
}

const materials = new Map<RoofCovering, THREE.MeshStandardMaterial>()
function coveringMaterial(covering: RoofCovering) {
  let m = materials.get(covering)
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color: COVERING_COLOR[covering],
      map: covering === 'timber' ? grainTexture() : null,
      roughness: covering === 'steel-moro' ? 0.42 : covering === 'timber' ? 0.7 : 0.95,
      metalness: covering === 'steel-moro' ? 0.55 : 0,
    })
    materials.set(covering, m)
  }
  return m
}

/** Deterministic variation, so the roof looks the same on every render. */
const jitter = (i: number) => {
  const v = Math.sin(i * 91.17 + 12.9898) * 43758.5453
  return v - Math.floor(v)
}

interface Piece { x: number; y: number; z: number; sx: number; sy: number; sz: number; tilt: number }

/** Boards, shingle tabs or standing seams in the slope's own frame: x across, y up, z down-slope. */
function pieces(covering: RoofCovering, width: number, length: number): Piece[] {
  const out: Piece[] = []
  if (covering === 'timber') {
    const count = Math.max(1, Math.round(width / 0.13))
    const w = width / count
    for (let i = 0; i < count; i++) out.push({ x: -width / 2 + w * (i + 0.5), y: 0.008, z: 0, sx: w - 0.006, sy: 0.016, sz: length, tilt: 0 })
  } else if (covering === 'steel-moro') {
    out.push({ x: 0, y: 0.003, z: 0, sx: width, sy: 0.006, sz: length, tilt: 0 })
    const count = Math.max(2, Math.round(width / 0.28))
    for (let i = 0; i <= count; i++) out.push({ x: -width / 2 + 0.012 + ((width - 0.024) / count) * i, y: 0.018, z: 0, sx: 0.022, sy: 0.03, sz: length, tilt: 0 })
  } else {
    const exposure = 0.14
    const tab = 0.2
    for (let row = 0; row * exposure < length; row++) {
      const z = -length / 2 + row * exposure
      const depth = Math.min(exposure + 0.06, length - row * exposure)
      for (let x = -width / 2 - (row % 2 ? tab / 2 : 0); x < width / 2; x += tab) {
        const x0 = Math.max(-width / 2, x)
        const x1 = Math.min(width / 2, x + tab - 0.005)
        // Each course is tipped up at its lower edge, where it laps the course below.
        if (x1 - x0 > 0.02) out.push({ x: (x0 + x1) / 2, y: 0.011, z: z + depth / 2, sx: x1 - x0, sy: 0.009, sz: depth, tilt: -0.05 })
      }
    }
  }
  return out
}

/** Real relief on top of one roof slab. Presentation only: quantities still come from the slab geometry. */
export function RoofRelief({ slab, covering }: { slab: RoofSlab; covering: RoofCovering }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const layout = useMemo(() => {
    const corners = slab.corners.map((c) => new THREE.Vector3(...c))
    const [a, b, , d] = corners as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]
    const normal = new THREE.Vector3().crossVectors(b.clone().sub(a), d.clone().sub(a)).normalize()
    if (normal.y < 0) normal.negate()
    const down = new THREE.Vector3(0, -1, 0).addScaledVector(normal, normal.y).normalize()
    if (down.lengthSq() < 0.5) down.set(0, 0, 1)
    const across = new THREE.Vector3().crossVectors(normal, down).normalize()
    const centre = corners.reduce((sum, c) => sum.add(c), new THREE.Vector3()).multiplyScalar(0.25)
    const extent = (axis: THREE.Vector3) => 2 * Math.max(...corners.map((c) => Math.abs(c.clone().sub(centre).dot(axis))))
    const origin = centre.addScaledVector(normal, slab.thicknessM)
    const quaternion = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, normal, down))
    const width = extent(across)
    const length = extent(down)
    return { origin, quaternion, width, length, parts: pieces(covering, width, length) }
  }, [slab, covering])

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const matrix = new THREE.Matrix4()
    const rotation = new THREE.Quaternion()
    const color = new THREE.Color()
    const spread = covering === 'steel-moro' ? 0.03 : covering === 'timber' ? 0.12 : 0.15
    layout.parts.forEach((p, i) => {
      rotation.setFromAxisAngle(new THREE.Vector3(1, 0, 0), p.tilt)
      matrix.compose(new THREE.Vector3(p.x, p.y, p.z), rotation, new THREE.Vector3(p.sx, p.sy, p.sz))
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, color.setScalar(1 - spread / 2 + jitter(i) * spread))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [layout, covering])

  const shingles = covering.startsWith('shingles')
  return (
    <group position={layout.origin} quaternion={layout.quaternion}>
      {shingles && (
        <mesh position={[0, 0.003, 0]} material={underlay} receiveShadow>
          <boxGeometry args={[layout.width, 0.006, layout.length]} />
        </mesh>
      )}
      <instancedMesh key={layout.parts.length} ref={ref} args={[shingles ? shingleTab : unitBox, coveringMaterial(covering), layout.parts.length]} castShadow receiveShadow />
    </group>
  )
}

const gutterMetal = new THREE.MeshStandardMaterial({ color: '#6b4a38', roughness: 0.35, metalness: 0.7, side: THREE.DoubleSide })

export function HipCap({ slab, previous, covering }: { slab: RoofSlab; previous: RoofSlab; covering: RoofCovering }) {
  const geometry = useMemo(() => buildHipCapGeometry(slab, previous), [slab, previous])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <mesh geometry={geometry} material={coveringMaterial(covering)} castShadow receiveShadow />
}

/** Trim the perimeter of a roof face, leaving the gable ridge and the hips free for their caps. */
export function RoofFascia({ slab, config }: { slab: RoofSlab; config: CabinConfiguration }) {
  const { woodTone, frame } = config.finishes
  const paintedWhite = config.productId === 'casetta-bologna-3x3' && frame === 'white'
  const material = fasciaMaterial(woodTone, paintedWhite)
  const isHip = config.footprint?.shape === 'corner'
  const perimeter = slab.corners.slice(0, isHip ? 2 : 4).map((point) => new THREE.Vector3(...point))
  const diagonal = new THREE.Vector3(...slab.corners[2]).sub(perimeter[0]!)
  const normal = perimeter[1]!.clone().sub(perimeter[0]!).cross(diagonal).normalize()
  const height = Math.max(0.066, slab.thicknessM + 0.028)
  const thickness = 0.018
  return (isHip ? [0] : [0, 1, 2, 3]).map((index) => {
    const start = perimeter[index]!
    const end = perimeter[(index + 1) % perimeter.length]!
    if (!isHip && config.roof.type === 'gable' && index === 1) return null
    const edge = end.clone().sub(start)
    const yaw = Math.atan2(-edge.z, edge.x)
    const pitch = Math.atan2(edge.y, Math.hypot(edge.x, edge.z))
    const centre = start.clone().lerp(end, 0.5)
    centre.y += slab.thicknessM / Math.abs(normal.y) - height / 2
    return <mesh key={index} position={centre} rotation={new THREE.Euler(0, yaw, pitch, 'YXZ')} material={material} castShadow receiveShadow>
      <boxGeometry args={[edge.length() + thickness, height, thickness]} />
    </mesh>
  })
}

/** Ridge capping, plus half-round gutters and downpipes when that accessory is selected (rectangular gables). */
export function RoofTrim({ config }: { config: CabinConfiguration }) {
  const { widthM: W, depthM: D } = config.dimensions
  const { type, pitchDeg, overhangM: o, covering, boardThicknessM } = config.roof
  const gable = type === 'gable' && !config.footprint
  const gutters = gable && config.accessories.gutters
  const front = D / 2 + frontRoofOverhang(config) + 0.03
  const back = -(D / 2 + rearRoofOverhang(config)) - 0.03
  const length = front - back
  const gutterGeometry = useMemo(() => new THREE.CylinderGeometry(0.055, 0.055, 1, 18, 1, true, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), [])
  useEffect(() => () => gutterGeometry.dispose(), [gutterGeometry])
  if (!gable) return null
  const pitch = (pitchDeg * Math.PI) / 180
  const ridgeY = roofHeightAt(config, 0, 0) + (boardThicknessM ?? ROOF_LIMITS.slabThicknessM) / Math.cos(pitch) + 0.025
  const eaveY = roofHeightAt(config, W / 2 + o, 0)
  return (
    <group>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.065 * Math.cos(pitch), ridgeY - 0.065 * Math.sin(pitch), (front + back) / 2]}
          rotation={[0, 0, -side * pitch]} material={coveringMaterial(covering)} castShadow receiveShadow>
          <boxGeometry args={[0.15, 0.022, length]} />
        </mesh>
      ))}
      <mesh position={[0, ridgeY + 0.004, (front + back) / 2]} rotation={[Math.PI / 2, 0, 0]} material={coveringMaterial(covering)} castShadow>
        <cylinderGeometry args={[0.022, 0.022, length, 12]} />
      </mesh>
      {gutters && [-1, 1].map((side) => {
        const x = side * (W / 2 + o + 0.085)
        const drop = eaveY - 0.06
        return (
          <group key={`gutter${side}`}>
            <mesh geometry={gutterGeometry} material={gutterMetal} position={[x, eaveY - 0.01, (front + back) / 2]} scale={[1, 1, length]} rotation={[0, 0, Math.PI]} castShadow />
            {/* Elbow back to the wall, then straight down at the rear corner. */}
            <mesh position={[side * (W / 2 + o / 2 + 0.07), drop, -D / 2 + 0.12]} rotation={[0, 0, Math.PI / 2]} material={gutterMetal} castShadow>
              <cylinderGeometry args={[0.028, 0.028, o + 0.03, 12]} />
            </mesh>
            <mesh position={[side * (W / 2 + 0.055), (drop - 0.03) / 2, -D / 2 + 0.12]} material={gutterMetal} castShadow>
              <cylinderGeometry args={[0.028, 0.028, drop + 0.03, 12]} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}
