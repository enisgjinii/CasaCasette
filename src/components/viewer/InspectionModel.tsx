import { Html, Line } from '@react-three/drei'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { Group, InstancedMesh, Line3, Material, Matrix4, Mesh, Plane, Vector3, type Camera } from 'three'
import { t } from '@/lib/i18n'
import { formatNumber } from '@/lib/format'
import { useViewerStore, type InspectionPoint } from '@/store/viewerStore'
import { measurementDistance } from '@/domain/geometry/measurement'
import { GUIDE_LAYER } from './viewportSpace'

type MeshMaterial = Material | Material[]

/** Work on local copies so shared cabin and catalogue materials can still render elsewhere. */
function ClippedMaterials({ group, plane }: { group: React.RefObject<Group | null>; plane: Plane }) {
  const renderer = useThree((state) => state.gl)
  const invalidate = useThree((state) => state.invalidate)
  const stablePlane = useRef(new Plane())
  const originals = useRef(new Map<Mesh, { original: MeshMaterial; clipped: MeshMaterial }>())
  const materials = useRef(new Map<Material, Material>())
  const visibleMeshes = useRef(new Set<Mesh>())
  useLayoutEffect(() => {
    const previous = renderer.localClippingEnabled
    const touched = originals.current
    const copies = materials.current
    renderer.localClippingEnabled = true
    return () => {
      touched.forEach(({ original, clipped }, mesh) => { if (mesh.material === clipped) mesh.material = original })
      copies.forEach((material) => material.dispose())
      touched.clear()
      copies.clear()
      renderer.localClippingEnabled = previous
      invalidate()
    }
  }, [renderer, invalidate])
  useLayoutEffect(() => {
    stablePlane.current.copy(plane)
    invalidate()
  }, [plane, invalidate])
  useFrame(() => {
    const copy = (source: Material) => {
      const existing = materials.current.get(source)
      if (existing) return existing
      const material = source.clone()
      material.clippingPlanes = [...(source.clippingPlanes ?? []), stablePlane.current]
      material.clipShadows = true
      materials.current.set(source, material)
      return material
    }
    visibleMeshes.current.clear()
    group.current?.traverse((object) => {
      if (!(object instanceof Mesh)) return
      visibleMeshes.current.add(object)
      if (object.material === originals.current.get(object)?.clipped) return
      const original = object.material
      const clipped = Array.isArray(original) ? original.map(copy) : copy(original)
      originals.current.set(object, { original, clipped })
      object.material = clipped
    })
    for (const [mesh, record] of originals.current) {
      if (visibleMeshes.current.has(mesh)) continue
      if (mesh.material === record.clipped) mesh.material = record.original
      originals.current.delete(mesh)
    }
  })
  return null
}

function snapPoint(event: ThreeEvent<MouseEvent>, hit: ThreeEvent<MouseEvent>['intersections'][number], camera: Camera, width: number, height: number, plane: Plane | null) {
  if (!(hit.object instanceof Mesh) || !hit.face || event.altKey) return hit.point
  const mesh = hit.object
  const position = mesh.geometry.getAttribute('position')
  if (!position) return hit.point
  const matrix = mesh.matrixWorld.clone()
  if (mesh instanceof InstancedMesh && hit.instanceId !== undefined) {
    const transform = new Matrix4()
    mesh.getMatrixAt(hit.instanceId, transform)
    matrix.multiply(transform)
  }
  const corners = [hit.face.a, hit.face.b, hit.face.c].map((index) => new Vector3().fromBufferAttribute(position, index).applyMatrix4(matrix))
  const cursor = hit.point.clone().project(camera)
  const distance = (point: Vector3) => {
    if (plane && plane.distanceToPoint(point) < -0.0001) return Infinity
    const projected = point.clone().project(camera)
    return Math.hypot((projected.x - cursor.x) * width / 2, (projected.y - cursor.y) * height / 2)
  }
  const closest = (points: Vector3[], pixels: number) => points
    .map((point) => ({ point, distance: distance(point) }))
    .filter((item) => item.distance <= pixels).sort((a, b) => a.distance - b.distance)[0]?.point
  const edges = corners.map((corner, index) => new Line3(corner, corners[(index + 1) % 3]!)
    .closestPointToPoint(hit.point, true, new Vector3()))
  return closest(corners, 10) ?? closest(edges, 7) ?? hit.point
}

export function InspectionModel({ children, plane, projectId, measuring }: {
  children: ReactNode; plane: Plane | null; projectId: string; measuring: boolean
}) {
  const group = useRef<Group>(null)
  const { width, height } = useThree((state) => state.size)
  const camera = useThree((state) => state.camera)
  const pick = (event: ThreeEvent<MouseEvent>) => {
    if (event.delta > 5) return
    const belongs = (object: typeof event.object): boolean =>
      object === group.current || (!!object.parent && belongs(object.parent))
    const hit = event.intersections.find((item) => belongs(item.object) && (!plane || plane.distanceToPoint(item.point) >= -1e-5))
    if (!hit) return
    event.stopPropagation()
    const point = snapPoint(event, hit, camera, width, height, plane)
    useViewerStore.getState().pickMeasurement(projectId, point.toArray())
  }
  return <group ref={group} onClick={measuring ? pick : undefined}>
    {children}
    {plane && <ClippedMaterials group={group} plane={plane} />}
  </group>
}

function Endpoint({ point }: { point: InspectionPoint }) {
  return <mesh position={point} layers-mask={1 << GUIDE_LAYER}><sphereGeometry args={[0.023, 12, 8]} /><meshBasicMaterial color="#526c28" depthTest={false} /></mesh>
}

export function InspectionMeasurements({ projectId }: { projectId: string }) {
  const data = useViewerStore((state) => state.measurements)
  const mode = useViewerStore((state) => state.measurementMode)
  const visible = useViewerStore((state) => state.showMeasurements)
  if (!visible || data.projectId !== projectId) return null
  return <>
    {data.start && <Endpoint point={data.start} />}
    {data.lines.map(({ from, to, id }) => {
      const projected: InspectionPoint = mode === 'horizontal' ? [to[0], from[1], to[2]] : mode === 'vertical' ? [from[0], to[1], from[2]] : to
      const start = new Vector3(...from)
      const end = new Vector3(...projected)
      return <group key={id}>
        <Line points={[from, projected]} layers-mask={1 << GUIDE_LAYER} color="#526c28" lineWidth={2} depthTest={false} />
        {projected !== to && <Line points={[projected, to]} layers-mask={1 << GUIDE_LAYER} color="#526c28" dashed dashSize={0.07} gapSize={0.05} lineWidth={1} depthTest={false} />}
        <Endpoint point={from} /><Endpoint point={to} />
        <Html center zIndexRange={[10, 0]} position={start.clone().lerp(end, 0.5)} className="pointer-events-none whitespace-nowrap rounded-md bg-paper px-2 py-1 text-xs font-bold text-ink shadow-soft">
          {t('inspection.distance', { value: formatNumber(measurementDistance(from, to, mode), 2) })}
        </Html>
      </group>
    })}
  </>
}
