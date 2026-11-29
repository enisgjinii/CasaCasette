import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import type { Selection } from '@/store/projectStore'
import { useViewerStore, type ViewPreset } from '@/store/viewerStore'
import { registerCameraReader } from '@/lib/cameraBookmarks'
import { viewportSpace } from './viewportSpace'

export interface FramingBounds {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

type Lens = THREE.PerspectiveCamera | THREE.OrthographicCamera
type Pose = { target: THREE.Vector3; offset: THREE.Vector3; halfHeight: number }
type Transition = { from: Pose; to: Pose; elapsed: number }
interface Props {
  widthM: number
  depthM: number
  totalHeightM: number
  buildingHeightM: number
  view: ViewPreset
  nonce: number
  animate: boolean
  autoRotate?: boolean
  turntable?: boolean
  framingScale?: number
  enabled?: boolean
  bounds?: FramingBounds
  buildingBounds: FramingBounds
  insetRight: number
  compactChrome: boolean
  selection: Selection
  projectId: string
  productId?: string
}

const FOV = 32
const TAN_HALF_FOV = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
const directions = {
  iso: [1, 1, 1], front: [0, 0, 1], back: [0, 0, -1],
  left: [-1, 0, 0], right: [1, 0, 0], top: [0, 1, 0],
} as const

function viewDirection(view: ViewPreset, productId?: string): readonly [number, number, number] {
  if (view === 'catalogue') {
    if (productId === 'casetta-venezia-3x3') return [1, 0.37, 1]
    if (productId === 'casetta-pescara-6x4' || productId?.startsWith('casetta-bologna-')) return [-0.7, 0.35, 1]
    return [0.72, 0.38, 1]
  }
  return directions[view === 'interior' ? 'iso' : view]
}

const isOrtho = (camera: Lens): camera is THREE.OrthographicCamera => 'isOrthographicCamera' in camera

function spanAtTarget(camera: Lens, target: THREE.Vector3) {
  return isOrtho(camera) ? 1 / camera.zoom : camera.position.distanceTo(target) * TAN_HALF_FOV
}

function poseForBox(box: THREE.Box3, direction: THREE.Vector3, aspect: number, scale = 1): Pose {
  const target = box.getCenter(new THREE.Vector3())
  const size = box.getSize(new THREE.Vector3()).multiplyScalar(0.5)
  const right = new THREE.Vector3(direction.z, 0, -direction.x)
  if (right.lengthSq() < 1e-12) right.set(1, 0, 0)
  right.normalize()
  const up = direction.clone().cross(right)
  const extent = (axis: THREE.Vector3) => size.x * Math.abs(axis.x) + size.y * Math.abs(axis.y) + size.z * Math.abs(axis.z)
  const halfHeight = Math.max(0.12, Math.max(extent(up), extent(right) / aspect) * 1.2 * scale)
  return { target, halfHeight, offset: direction.clone().multiplyScalar(halfHeight / TAN_HALF_FOV + extent(direction) * scale) }
}

function applyPose(camera: Lens, controls: OrbitControlsImpl, pose: Pose) {
  controls.target.copy(pose.target)
  camera.position.copy(pose.target).add(pose.offset)
  if (isOrtho(camera)) {
    camera.zoom = 1 / pose.halfHeight
    camera.updateProjectionMatrix()
  }
  controls.update()
}

function selectedBounds(scene: THREE.Scene, selection: Selection) {
  const box = new THREE.Box3()
  if (!selection) return box
  scene.traverseVisible((object) => {
    const item = object.userData.selection as Selection | undefined
    if (item?.kind !== selection.kind) return
    if ('id' in selection && (!('id' in item) || selection.id !== item.id)) return
    if (selection.kind === 'wall' && (item.kind !== 'wall' || item.wall !== selection.wall)) return
    box.expandByObject(object)
  })
  return box
}

/** Both lenses use the same orbit target and are owned by the existing R3F viewport. */
export function CameraRig(props: Props) {
  const { view, nonce, animate, autoRotate, enabled = true, framingScale = 1, projectId } = props
  const camera = useThree((s) => s.camera) as Lens
  const get = useThree((s) => s.get)
  const set = useThree((s) => s.set)
  const invalidate = useThree((s) => s.invalidate)
  const { width, height } = useThree((s) => s.size)
  const panTool = useViewerStore((s) => s.viewportTool === 'pan')
  const projection = useViewerStore((s) => s.projection)
  const orbitDirection = useViewerStore((s) => s.orbitDirection)
  const zoomCommand = useViewerStore((s) => s.zoom)
  const recall = useViewerStore((s) => s.cameraRecall)
  const rotationSpeed = useViewerStore((s) => s.turntableSpeed)
  const [perspective] = useState(() => get().camera as THREE.PerspectiveCamera)
  const [orthographic] = useState(() => Object.assign(new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 200), { manual: true }))
  const controls = useRef<OrbitControlsImpl>(null)
  const target = useRef(new THREE.Vector3())
  const transition = useRef<Transition | null>(null)
  const first = useRef(true)
  const lastZoom = useRef(zoomCommand.nonce)
  const lastRecall = useRef(recall?.nonce)
  const latest = useRef(props)
  latest.current = props
  const aspect = width / Math.max(1, height)
  const usable = viewportSpace(width, height, props.insetRight, props.compactChrome)
  const usableAspect = Math.max(0.1, usable.width / usable.height)
  const verticalScale = Math.max(1, height / usable.height)
  const span = Math.max(props.widthM, props.depthM, props.totalHeightM, (props.bounds?.maxX ?? 0) - (props.bounds?.minX ?? 0), (props.bounds?.maxZ ?? 0) - (props.bounds?.minZ ?? 0))

  useLayoutEffect(() => () => {
    if (get().camera === orthographic) set({ camera: perspective })
  }, [get, set, perspective, orthographic])

  useLayoutEffect(() => {
    orthographic.left = -aspect
    orthographic.right = aspect
    orthographic.updateProjectionMatrix()
    perspective.near = 0.02
    perspective.updateProjectionMatrix()
    const next = enabled && projection === 'orthographic' ? orthographic : perspective
    const previous = get().camera as Lens
    if (previous !== next) {
      transition.current = null
      const halfHeight = spanAtTarget(previous, target.current)
      next.position.copy(previous.position)
      next.quaternion.copy(previous.quaternion)
      if (isOrtho(next)) next.zoom = 1 / Math.max(halfHeight, 0.01)
      else next.position.sub(target.current).normalize().multiplyScalar(halfHeight / TAN_HALF_FOV).add(target.current)
      next.updateProjectionMatrix()
      set({ camera: next })
    }
    invalidate()
  }, [aspect, enabled, projection, perspective, orthographic, get, set, invalidate])

  useLayoutEffect(() => {
    if (controls.current) {
      controls.current.target.copy(target.current)
      controls.current.update()
    }
  }, [camera])

  const frame = useRef({ aspect: usableAspect, verticalScale })
  frame.current = { aspect: usableAspect, verticalScale }
  const fittedAspect = useRef(usableAspect)
  const resizeScale = useRef(1)
  useLayoutEffect(() => {
    const orbit = controls.current
    if (!orbit || first.current || !enabled) return
    const nextScale = Math.max(1, fittedAspect.current / usableAspect)
    const factor = nextScale / resizeScale.current
    resizeScale.current = nextScale
    if (Math.abs(factor - 1) < 0.002) return
    const lens = get().camera as Lens
    const scale = (pose: Pose) => {
      pose.offset.multiplyScalar(factor)
      pose.halfHeight *= factor
    }
    const pose = { target: orbit.target.clone(), offset: lens.position.clone().sub(orbit.target), halfHeight: spanAtTarget(lens, orbit.target) }
    if (transition.current) {
      scale(transition.current.from)
      scale(transition.current.to)
    }
    scale(pose)
    applyPose(lens, orbit, pose)
    invalidate()
  }, [usableAspect, enabled, get, invalidate])

  const reframe = () => {
    fittedAspect.current = frame.current.aspect
    resizeScale.current = 1
  }
  const go = (pose: Pose, immediate: boolean) => {
    const c = controls.current
    if (!c) return
    const lens = get().camera as Lens
    transition.current = immediate ? null : {
      from: { target: c.target.clone(), offset: lens.position.clone().sub(c.target), halfHeight: spanAtTarget(lens, c.target) },
      to: pose, elapsed: 0,
    }
    if (immediate) applyPose(lens, c, pose)
    invalidate()
  }

  const boxFor = (entireScene: boolean) => {
    const p = latest.current
    const b = entireScene ? p.bounds : p.buildingBounds
    return new THREE.Box3(
      new THREE.Vector3((b?.minX ?? -p.widthM / 2) - 0.25, 0, (b?.minZ ?? -p.depthM / 2) - 0.25),
      new THREE.Vector3((b?.maxX ?? p.widthM / 2) + 0.25, entireScene ? p.totalHeightM : p.buildingHeightM, (b?.maxZ ?? p.depthM / 2) + 0.25),
    )
  }

  useEffect(() => {
    const direction = new THREE.Vector3(...(orbitDirection ?? viewDirection(view, latest.current.productId))).normalize()
    reframe()
    go(poseForBox(boxFor(true), direction, frame.current.aspect, framingScale * frame.current.verticalScale), first.current || !animate)
    first.current = false
    // A geometry edit and a projection-only switch preserve the current orbit pose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, nonce, orbitDirection, projectId])

  useEffect(() => {
    const c = controls.current
    if (!c || zoomCommand.nonce === lastZoom.current) return
    lastZoom.current = zoomCommand.nonce
    const lens = get().camera as Lens
    const offset = lens.position.clone().sub(c.target)
    const direction = offset.clone().normalize()
    if (zoomCommand.kind === 'in' || zoomCommand.kind === 'out') {
      const factor = zoomCommand.kind === 'in' ? 0.8 : 1.25
      go({ target: c.target.clone(), offset: offset.multiplyScalar(factor), halfHeight: spanAtTarget(lens, c.target) * factor }, !animate)
    } else {
      const box = zoomCommand.kind === 'focus' ? selectedBounds(get().scene, latest.current.selection) : boxFor(zoomCommand.kind === 'fit')
      if (!box.isEmpty()) {
        reframe()
        go(poseForBox(box, direction, frame.current.aspect, frame.current.verticalScale), !animate)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoomCommand])

  useEffect(() => {
    if (!enabled) return
    return registerCameraReader(() => {
      const lens = get().camera as Lens
      const centre = controls.current?.target
      if (!centre) return null
      return {
        target: centre.toArray(), offset: lens.position.clone().sub(centre).toArray(),
        halfHeight: spanAtTarget(lens, centre),
        projection: isOrtho(lens) ? 'orthographic' : 'perspective',
      }
    })
  }, [enabled, get])

  useEffect(() => {
    if (!enabled || !recall || lastRecall.current === recall.nonce) return
    lastRecall.current = recall.nonce
    const { target, offset, halfHeight } = recall.pose
    reframe()
    go({ target: new THREE.Vector3(...target), offset: new THREE.Vector3(...offset), halfHeight }, !animate)
    // The desired camera changes only when the user recalls a saved view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, recall])

  useFrame((_, dt) => {
    const g = transition.current
    const c = controls.current
    if (!g || !c) return
    g.elapsed = Math.min(1, g.elapsed + Math.min(dt, 0.05) / 0.48)
    const k = THREE.MathUtils.smootherstep(g.elapsed, 0, 1)
    const from = new THREE.Spherical().setFromVector3(g.from.offset)
    const to = new THREE.Spherical().setFromVector3(g.to.offset)
    const turn = Math.atan2(Math.sin(to.theta - from.theta), Math.cos(to.theta - from.theta))
    from.set(THREE.MathUtils.lerp(from.radius, to.radius, k), THREE.MathUtils.lerp(from.phi, to.phi, k), from.theta + turn * k)
    applyPose(camera, c, {
      target: g.from.target.clone().lerp(g.to.target, k),
      offset: new THREE.Vector3().setFromSpherical(from),
      halfHeight: THREE.MathUtils.lerp(g.from.halfHeight, g.to.halfHeight, k),
    })
    if (g.elapsed === 1) transition.current = null
    else invalidate()
  })

  return <OrbitControls
    ref={controls}
    makeDefault
    enabled={enabled}
    enablePan={enabled}
    mouseButtons={{ LEFT: panTool ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.PAN }}
    touches={{ ONE: panTool ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
    zoomToCursor={enabled}
    enableDamping={animate}
    dampingFactor={0.13}
    minDistance={Math.max(0.08, span * 0.012)}
    maxDistance={Math.max(25, span * 12)}
    minZoom={1 / Math.max(20, span * 4)}
    maxZoom={25}
    maxPolarAngle={Math.PI / 2}
    autoRotate={autoRotate || props.turntable}
    autoRotateSpeed={props.turntable ? rotationSpeed : 0.7}
    onStart={() => {
      transition.current = null
      if (props.turntable) useViewerStore.getState().setTurntable(false)
    }}
    onChange={() => { if (controls.current) target.current.copy(controls.current.target) }}
  />
}
