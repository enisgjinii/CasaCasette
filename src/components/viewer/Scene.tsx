import { caravanShelter } from '@/domain/geometry/shelter'
import { OrientationCube } from './OrientationCube'
import { ContextObjects } from './ContextObjects'
import { contextPlacements } from '@/domain/context/context'
import { DEFAULT_SCENE_PRESENTATION, useViewerStore } from '@/store/viewerStore'
import { SceneReadiness } from './SceneReadiness'
import { Canvas, useThree } from '@react-three/fiber'
import { ContactShadows, Environment } from '@react-three/drei'
import { Component, type ReactNode, Suspense, useDeferredValue, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { extensionPlanBounds } from '@/domain/geometry/extension'
import { frontRoofOverhang, leftPorchWidth, totalHeight } from '@/domain/geometry/roofs'
import type { Props } from './sceneProps'
import { registerCapture } from '@/lib/capture'
import { usePrefersReducedMotion } from '@/hooks/useMediaQuery'
import { TEXTURE_EVENT } from './textures'
import { BuildingModel } from './BuildingModel'
import { floorConfig, floorPlacements, levelsOf } from '@/domain/building/levels'
import { Ground, GROUND_Y } from './Ground'
import { ViewInset } from './ViewInset'
import { AssemblyRig } from './AssemblyRig'
import { CameraRig } from './CameraRig'
import { WalkthroughRig } from './WalkthroughRig'
import { DimensionOverlay } from './DimensionOverlay'
import { InspectionModel, InspectionMeasurements } from './InspectionModel'
import { ExplosionRig } from './ExplosionRig'
import { EditorStateContext } from './editorState'
import { GUIDE_LAYER } from './viewportSpace'
import { assemblyPart } from './assembly'

/** The sky reflection is decoration: if its file fails to load, the viewer keeps working without it. */
class OptionalEnvironment extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

/** Redraws the (demand-mode) canvas when an image texture finishes loading. */
function TextureWatcher() {
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    window.addEventListener(TEXTURE_EVENT, invalidate as () => void)
    return () => window.removeEventListener(TEXTURE_EVENT, invalidate as () => void)
  }, [invalidate])
  return null
}

function SceneExposure({ exposure }: { exposure: number }) {
  const gl = useThree((state) => state.gl)
  const invalidate = useThree((state) => state.invalidate)
  useEffect(() => {
    gl.toneMappingExposure = exposure
    invalidate()
  }, [gl, invalidate, exposure])
  return null
}

const lighting = {
  night: { key: '#a7baf0', intensity: 0.32, fill: '#95aadc', hemisphere: '#7186bd', env: 0.13 },
  garden: { key: '#fff9ef', intensity: 2.4, fill: '#fff7ec', hemisphere: '#f6f3ec', env: 0.65 },
  studio: { key: '#fffaf1', intensity: 2.2, fill: '#f6f3ec', hemisphere: '#f4f1e9', env: 0.48 },
  evening: { key: '#ffd6a1', intensity: 1.8, fill: '#ffd4b2', hemisphere: '#f8e5d4', env: 0.55 },
}

export default function Scene({
  config,
  isolatedFloorId,
  cutaway,
  explosion = 0,
  walkthrough = false,
  onReady,
  selection = null,
  onSelect = () => undefined,
  onMoveOpening,
  view = 'iso',
  viewNonce = 0,
  showDimensions = false,
  detailedDimensions = false,
  showRoof = true,
  interactive = true,
  autoRotate = false,
  showcase = false,
  assembly,
  insetRight = 0,
}: Props) {
  const reduced = usePrefersReducedMotion()
  const contextGroup = useRef<THREE.Group>(null)
  const groundGroup = useRef<THREE.Group>(null)
  const contactShadow = useRef<THREE.Group>(null)
  // Heavy geometry rebuilds yield to input handling so sliders stay responsive.
  const deferred = useDeferredValue(config)
  const placements = floorPlacements(deferred)
  const top = placements.at(-1)!
  const totalH = top.elevationM + totalHeight(floorConfig(deferred, top.floor, true))
  const floors = levelsOf(deferred).floors
  const activePlacement = placements.find((p) => p.floor.id === levelsOf(deferred).activeFloorId) ?? placements[0]!
  /** Interior view and walkthrough put the camera inside; the orbit camera is removed meanwhile. */
  const inside = walkthrough || view === 'interior'
  const exploded = explosion > 0 && !inside
  const framedHeight = totalH + (exploded ? explosion / 100 * (1.05 + (floors.length - 1) * 1.6) : 0)
  // Frame the camera on everything that is actually visible, extension included.
  useEffect(() => () => registerCapture(null), [])
  const panTool = useViewerStore((s) => s.viewportTool === 'pan')
  /** Only the editor reflects temporary view choices; the quotation snapshot and showcase show the saved design. */
  const editor = interactive && !showcase
  const showContext = useViewerStore((s) => editor ? s.showContext : s.contextPreference)
  const hiddenLayers = useViewerStore((s) => s.hiddenLayers)
  const layers = editor ? hiddenLayers : undefined
  const section = useViewerStore((s) => s.section)
  const presenting = useViewerStore((s) => s.presenting) && interactive && !showcase
  const compactChrome = interactive && !showcase && !presenting && !inside
  const turntable = useViewerStore((s) => s.turntable) && presenting && !reduced
  const measuring = useViewerStore((s) => s.measuring) && !presenting && !inside && interactive && !showcase
  const presentation = useViewerStore((state) => state.presentation)
  const { environment, time, interior, azimuth, elevation, sunlight, ambientLight, interiorBrightness, shadows: showShadows, exposure } = editor ? presentation : DEFAULT_SCENE_PRESENTATION
  const environmentLighting = lighting[time === 'day' ? environment : time]
  const bearing = THREE.MathUtils.degToRad(azimuth)
  const altitude = THREE.MathUtils.degToRad(time === 'day' ? elevation : Math.max(5, elevation - 29))
  const sunTarget = useMemo(() => new THREE.Object3D(), [])
  const interiorLight = interior !== 'off' && !deferred.carport && !deferred.openFront
  const context = useMemo(() => {
    if (!showContext || showcase || walkthrough || exploded || deferred.id !== config.id) return []
    const items = contextPlacements(deferred)
    return inside ? items.filter((item) => item.surface === 'floor') : items
  }, [deferred, config.id, showContext, showcase, walkthrough, exploded, inside])
  const buildingBounds = useMemo(() => {
    const annex = caravanShelter(deferred)
    const ext = deferred.extension ? extensionPlanBounds(deferred, deferred.extension) : undefined
    const { widthM: W, depthM: D } = deferred.dimensions
    return {
      minX: Math.min(-W / 2 - leftPorchWidth(deferred), ext?.minX ?? 0), maxX: Math.max(W / 2, ext?.maxX ?? 0, annex?.maxX ?? 0),
      minZ: Math.min(-D / 2, ext?.minZ ?? 0), maxZ: Math.max(D / 2, ext?.maxZ ?? 0),
    }
  }, [deferred])
  const bounds = useMemo(() => context.reduce((b, i) => ({
    minX: Math.min(b.minX, i.x - i.sizeX / 2), maxX: Math.max(b.maxX, i.x + i.sizeX / 2),
    minZ: Math.min(b.minZ, i.z - i.sizeZ / 2), maxZ: Math.max(b.maxZ, i.z + i.sizeZ / 2),
  }), buildingBounds), [buildingBounds, context])
  const eave = Math.max(0.35, deferred.roof.overhangM, frontRoofOverhang(deferred))
  const halfX = (bounds.maxX - bounds.minX) / 2 + eave
  const halfZ = (bounds.maxZ - bounds.minZ) / 2 + eave
  const height = Math.max(framedHeight, ...context.map((item) => item.height))
  const centre: [number, number, number] = [(bounds.minX + bounds.maxX) / 2, (height + GROUND_Y) / 2, (bounds.minZ + bounds.maxZ) / 2]
  const sinBearing = Math.sin(bearing), cosBearing = Math.cos(bearing)
  const sinAltitude = Math.sin(altitude), cosAltitude = Math.cos(altitude)
  // Project the scene box onto the sun's screen axes, including the roof and contextual objects.
  const shadowHalfWidth = halfX * Math.abs(cosBearing) + halfZ * Math.abs(sinBearing) + 0.35
  const shadowHalfHeight = (halfX * Math.abs(sinBearing) + halfZ * Math.abs(cosBearing)) * sinAltitude + centre[1] * cosAltitude + 0.45
  const sunDistance = Math.max(13, Math.hypot(halfX, halfZ, centre[1]) + 2)
  const plane = useMemo(() => {
    if (!interactive || showcase || inside || presenting || section.axis === 'off') return null
    const axes = {
      width: [buildingBounds.minX - deferred.roof.overhangM, buildingBounds.maxX + deferred.roof.overhangM],
      depth: [buildingBounds.minZ - eave, buildingBounds.maxZ + eave],
      height: [GROUND_Y, framedHeight],
    }
    const [low, high] = axes[section.axis] as [number, number]
    const position = THREE.MathUtils.lerp(low - 0.25, high + 0.25, section.position / 100)
    const direction = section.inverted ? 1 : -1
    const normal = new THREE.Vector3()
    normal.setComponent(section.axis === 'width' ? 0 : section.axis === 'height' ? 1 : 2, direction)
    return new THREE.Plane(normal, -position * direction)
  }, [section, buildingBounds, eave, deferred.roof.overhangM, framedHeight, interactive, showcase, inside, presenting])
  const canEdit = interactive && !presenting && !inside && !panTool && !measuring && !plane && !exploded && !assembly

  return (
    <Canvas
      style={{ touchAction: 'none' }}
      shadows={{ type: THREE.PCFShadowMap }}
      dpr={[1, 1.5]}
      frameloop={autoRotate || turntable ? 'always' : 'demand'}
      camera={{ fov: 32, near: 0.1, far: 200, position: [8, 5, 10] }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      onCreated={(state) => {
        const { gl } = state
        if (import.meta.env.DEV) (window as unknown as { __r3f: unknown }).__r3f = state
        gl.toneMapping = THREE.NeutralToneMapping
        gl.setClearColor(0x000000, 0)
        registerCapture((options) => {
          const lens = state.get().camera as THREE.PerspectiveCamera | THREE.OrthographicCamera
          const camera = lens.clone()
          const size = gl.getSize(new THREE.Vector2())
          const pixelRatio = gl.getPixelRatio()
          const available = gl.getContext().getParameter(gl.getContext().MAX_VIEWPORT_DIMS) as Int32Array
          const sourceAspect = size.x / size.y
          const ratio = { current: sourceAspect, square: 1, classic: 4 / 3, wide: 16 / 9, portrait: 3 / 4 }[options?.ratio ?? 'current']
          const maxEdge = Math.min({ standard: 1280, high: 2560, '4k': 3840 }[options?.resolution ?? 'standard'], available[0]!, available[1]!, gl.capabilities.maxTextureSize)
          const width = options ? Math.round(maxEdge * Math.min(1, ratio)) : gl.domElement.width
          const height = options ? Math.round(maxEdge / Math.max(1, ratio)) : gl.domElement.height
          if (width < 1 || height < 1) return ''
          const boundsScale = Math.max(1, sourceAspect / (width / height))
          camera.clearViewOffset()
          if (camera instanceof THREE.PerspectiveCamera) {
            camera.aspect = width / height
            camera.zoom /= boundsScale
          } else {
            const halfHeight = (camera.top - camera.bottom) / 2
            camera.left = -halfHeight * width / height
            camera.right = -camera.left
            camera.zoom /= boundsScale
          }
          camera.updateProjectionMatrix()
          const out = document.createElement('canvas')
          out.width = width
          out.height = height
          const ctx = out.getContext('2d')
          if (!ctx) return ''
          const background = state.scene.background
          const dimmed: [THREE.LightShadow, number][] = []
          const hidden: THREE.Object3D[] = []
          const hide = (object: THREE.Object3D | null) => {
            if (object?.visible) { object.visible = false; hidden.push(object) }
          }
          try {
            if (options?.transparent) state.scene.background = null
            if (options?.includeGuides === false) camera.layers.disable(GUIDE_LAYER)
            if (options?.includeContext === false) hide(contextGroup.current)
            if (options?.includeGround === false) hide(groundGroup.current)
            if (options?.includeShadows === false || options?.includeContext === false) hide(contactShadow.current)
            if (options?.includeShadows === false) state.scene.traverse((object) => {
              const light = object as THREE.DirectionalLight
              if (light.isLight && light.castShadow) { dimmed.push([light.shadow, light.shadow.intensity]); light.shadow.intensity = 0 }
            })
            gl.setPixelRatio(1)
            gl.setSize(width, height, false)
            gl.render(state.scene, camera)
            if (!options?.transparent) {
              ctx.fillStyle = '#fff'
              ctx.fillRect(0, 0, width, height)
            }
            ctx.drawImage(gl.domElement, 0, 0)
            return out.toDataURL('image/png')
          } finally {
            hidden.forEach((object) => { object.visible = true })
            dimmed.forEach(([shadow, intensity]) => { shadow.intensity = intensity })
            state.scene.background = background
            gl.setSize(size.x, size.y, false)
            gl.setPixelRatio(pixelRatio)
            state.invalidate()
          }
        })
      }}
      onPointerMissed={() => canEdit && onSelect(null)}
    >
      {time === 'night' && <color attach="background" args={['#1a2438']} />}
      {/* One warm sun for form and shadows; the outdoor HDR supplies sky fill and reflections. */}
      <primitive object={sunTarget} position={centre} />
      <directionalLight
        target={sunTarget}
        position={[centre[0] + sunDistance * cosAltitude * sinBearing, centre[1] + sunDistance * sinAltitude, centre[2] + sunDistance * cosAltitude * cosBearing]}
        color={environmentLighting.key}
        intensity={environmentLighting.intensity * sunlight / 100}
        castShadow={showShadows}
        shadow-mapSize={[2048, 2048]}
        shadow-radius={3}
        shadow-bias={-0.0002}
        shadow-normalBias={0.012}
      >
        <orthographicCamera attach="shadow-camera" args={[-shadowHalfWidth, shadowHalfWidth, shadowHalfHeight, -shadowHalfHeight, 1, sunDistance + 26]} />
      </directionalLight>
      {/* Soft fill from behind so walls facing away from the sun stay readable as timber. */}
      <directionalLight position={[-7, 5, -4]} color={environmentLighting.fill} intensity={(time === 'night' ? 0.38 : 0.85) * ambientLight / 100} />
      <hemisphereLight args={[environmentLighting.hemisphere, '#8a7660', (time === 'night' ? 0.35 : 0.6) * ambientLight / 100]} />
      {/* Its own boundary: loading the HDR must not suspend, and thereby reset, the whole canvas. */}
      {!layers?.environment && <OptionalEnvironment><Suspense fallback={null}>
        <Environment files="/environments/autumn-field-1k.hdr" resolution={256} background={false} environmentIntensity={environmentLighting.env * ambientLight / 100} />
      </Suspense></OptionalEnvironment>}
      <group ref={groundGroup}>
        {!showcase && !layers?.ground && <Ground studio={environment === 'studio'} onClick={measuring ? (event) => {
          if (event.delta <= 5) useViewerStore.getState().pickMeasurement(deferred.id, event.point.toArray())
        } : undefined} />}
        {showShadows && !layers?.ground && !plane && <ContactShadows ref={contactShadow} position={[centre[0], GROUND_Y + 0.004, centre[2]]} scale={[2 * halfX + 1.5, 2 * halfZ + 1.5]} opacity={environment === 'studio' ? 0.38 : 0.6} blur={1.8} far={1.4} resolution={512} color="#10120a" />}
      </group>
      <ViewInset right={insetRight} compactChrome={compactChrome} />

      <SceneExposure exposure={exposure} />
      <TextureWatcher />
      {interiorLight
        ? <pointLight position={[0, activePlacement.elevationM + activePlacement.floor.dimensions.wallHeightM - 0.24, 0]}
            color={interior === 'warm' ? '#ffddb1' : '#fff7e9'} intensity={(time === 'night' ? 16 : 8) * interiorBrightness / 100} distance={7} decay={2}
          />
        : inside && <pointLight position={[0, activePlacement.elevationM + 1.8, 0]} color="#ffe6c4" intensity={2.2} distance={8} decay={1.6} />}
      
      <EditorStateContext.Provider value={editor}>
      <InspectionModel plane={plane} projectId={deferred.id} measuring={measuring}>
        <BuildingModel
          isolatedFloorId={isolatedFloorId}
          cutaway={cutaway}
          explosion={inside ? 0 : explosion}
          config={deferred}
          hiddenLayers={layers}
          selection={canEdit ? selection : null}
          showRoof={showRoof}
          interactive={canEdit}
          onSelect={onSelect}
          onMoveOpening={onMoveOpening}
        />
        <group ref={contextGroup} userData={context.length ? assemblyPart(5, 0, [0, 0, 0]) : {}}>
          <ContextObjects items={context} interactive={canEdit} selection={canEdit ? selection : null} onSelect={onSelect} />
        </group>
      </InspectionModel>
      </EditorStateContext.Provider>
      {interactive && !inside && !showcase && !assembly && !plane && !measuring && <ExplosionRig amount={explosion} />}
      {interactive && !inside && !showcase && !presenting && <InspectionMeasurements projectId={deferred.id} />}
      {assembly && !reduced && !inside && !plane && !measuring && !exploded && <AssemblyRig onTimeline={assembly.onTimeline} />}
      {showDimensions && !inside && !plane && !measuring && !exploded && floors.length === 1 && (
        <DimensionOverlay config={deferred} detailed={detailedDimensions} insetRight={insetRight} editable={interactive && !showcase && !panTool} />
      )}
      {!inside && <CameraRig
        widthM={Math.max(...floors.map((f) => f.dimensions.widthM))}
        depthM={Math.max(...floors.map((f) => f.dimensions.depthM))}
        totalHeightM={Math.max(framedHeight, ...context.map((item) => item.height))}
        buildingHeightM={framedHeight}
        insetRight={insetRight}
        compactChrome={compactChrome}
        selection={selection}
        projectId={deferred.id}
        productId={deferred.productId}
        view={view}
        nonce={viewNonce}
        animate={!reduced}
        autoRotate={autoRotate && !reduced}
        turntable={turntable}
        framingScale={showcase ? 0.66 : 1}
        enabled={interactive}
        bounds={bounds}
        buildingBounds={buildingBounds}
      />}
      {!inside && interactive && !showcase && !presenting && <OrientationCube insetRight={insetRight} />}
      {inside && <WalkthroughRig key={walkthrough ? 'walk' : 'stand'} config={deferred} still={!walkthrough} />}
      <SceneReadiness revision={deferred} onReady={onReady} />
    </Canvas>
  )
}
