import { caravanShelter } from '@/domain/geometry/shelter'
import { OrientationCube } from './OrientationCube'
import { ContextObjects } from './ContextObjects'
import { contextPlacements } from '@/domain/context/context'
import { DEFAULT_SCENE_PRESENTATION, useViewerStore } from '@/store/viewerStore'
import { SceneReadiness } from './SceneReadiness'
import { Canvas, useThree } from '@react-three/fiber'
import { ContactShadows, Environment } from '@react-three/drei'
import { Suspense, useDeferredValue, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { extensionPlanBounds } from '@/domain/geometry/extension'
import { totalHeight } from '@/domain/geometry/roofs'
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
  garden: { key: '#fff9ef', intensity: 2.4, fill: '#fff7ec', hemisphere: '#f6f3ec', env: 0.65 },
  studio: { key: '#fffaf1', intensity: 2.2, fill: '#f6f3ec', hemisphere: '#f4f1e9', env: 0.48 },
  evening: { key: '#ffd6a1', intensity: 1.8, fill: '#ffd4b2', hemisphere: '#f8e5d4', env: 0.55 },
}

export default function Scene({
  config,
  isolatedFloorId,
  cutaway,
  exploded,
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
  // Heavy geometry rebuilds yield to input handling so sliders stay responsive.
  const deferred = useDeferredValue(config)
  const placements = floorPlacements(deferred)
  const top = placements.at(-1)!
  const totalH = top.elevationM + totalHeight(floorConfig(deferred, top.floor, true))
  const floors = levelsOf(deferred).floors
  const activePlacement = placements.find((p) => p.floor.id === levelsOf(deferred).activeFloorId) ?? placements[0]!
  /** Interior view and walkthrough put the camera inside; the orbit camera is removed meanwhile. */
  const inside = walkthrough || view === 'interior'
  // Frame the camera on everything that is actually visible, extension included.
  useEffect(() => () => registerCapture(null), [])
  const panTool = useViewerStore((s) => s.viewportTool === 'pan')
  const showContext = useViewerStore((s) => s.showContext)
  const presentation = useViewerStore((state) => state.presentation)
  const { environment, shadows: showShadows, exposure } = showcase ? DEFAULT_SCENE_PRESENTATION : presentation
  const environmentLighting = lighting[environment]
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
      minX: Math.min(-W / 2, ext?.minX ?? 0), maxX: Math.max(W / 2, ext?.maxX ?? 0, annex?.maxX ?? 0),
      minZ: Math.min(-D / 2, ext?.minZ ?? 0), maxZ: Math.max(D / 2, ext?.maxZ ?? 0),
    }
  }, [deferred])
  const bounds = useMemo(() => context.reduce((b, i) => ({
    minX: Math.min(b.minX, i.x - i.sizeX / 2), maxX: Math.max(b.maxX, i.x + i.sizeX / 2),
    minZ: Math.min(b.minZ, i.z - i.sizeZ / 2), maxZ: Math.max(b.maxZ, i.z + i.sizeZ / 2),
  }), buildingBounds), [buildingBounds, context])

  return (
    <Canvas
      style={{ touchAction: 'none' }}
      shadows={{ type: THREE.PCFShadowMap }}
      dpr={[1, 1.5]}
      frameloop={autoRotate ? 'always' : 'demand'}
      camera={{ fov: 32, near: 0.1, far: 200, position: [8, 5, 10] }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      onCreated={(state) => {
        const { gl } = state
        if (import.meta.env.DEV) (window as unknown as { __r3f: unknown }).__r3f = state
        gl.toneMapping = THREE.NeutralToneMapping
        gl.setClearColor(0x000000, 0)
        registerCapture(() => {
          // Render synchronously so the buffer is valid, then composite over white for a clean PNG.
          // Export a centred frame, without the on-screen offset for the settings panel.
          const camera = state.get().camera as THREE.PerspectiveCamera | THREE.OrthographicCamera
          const view = camera.view?.enabled ? { ...camera.view } : null
          camera.clearViewOffset()
          state.gl.render(state.scene, camera)
          const src = state.gl.domElement
          const out = document.createElement('canvas')
          out.width = src.width
          out.height = src.height
          const ctx = out.getContext('2d')
          if (!ctx) return ''
          ctx.fillStyle = '#fff'
          ctx.fillRect(0, 0, out.width, out.height)
          ctx.drawImage(src, 0, 0)
          if (view) camera.setViewOffset(view.fullWidth, view.fullHeight, view.offsetX, view.offsetY, view.width, view.height)
          state.invalidate()
          return out.toDataURL('image/png')
        })
      }}
      onPointerMissed={() => interactive && !panTool && onSelect(null)}
    >
      {/* One warm sun for form and shadows; the outdoor HDR supplies sky fill and reflections. */}
      <directionalLight
        position={[6, 9, 7]}
        color={environmentLighting.key}
        intensity={environmentLighting.intensity}
        castShadow={showShadows}
        shadow-mapSize={[2048, 2048]}
        shadow-radius={3}
        shadow-bias={-0.0002}
        shadow-normalBias={0.015}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-camera-near={1}
        shadow-camera-far={30}
      />
      {/* Soft fill from behind so walls facing away from the sun stay readable as timber. */}
      <directionalLight position={[-7, 5, -4]} color={environmentLighting.fill} intensity={0.85} />
      <hemisphereLight args={[environmentLighting.hemisphere, '#8a7660', 0.6]} />
      {/* Its own boundary: loading the HDR must not suspend, and thereby reset, the whole canvas. */}
      <Suspense fallback={null}>
        <Environment files="/environments/autumn-field-1k.hdr" resolution={256} background={false} environmentIntensity={environmentLighting.env} />
      </Suspense>
      {!showcase && <Ground studio={environment === 'studio'} />}
      {showShadows && <ContactShadows position={[0, GROUND_Y + 0.004, 0]} scale={16} opacity={environment === 'studio' ? 0.38 : 0.6} blur={1.8} far={1.4} resolution={512} color="#10120a" />}
      <ViewInset right={insetRight} />

      <SceneExposure exposure={exposure} />
      <TextureWatcher />
      {inside && <pointLight position={[0, activePlacement.elevationM + 1.8, 0]} color="#ffe6c4" intensity={2.2} distance={8} decay={1.6} />}
      
      <BuildingModel
        isolatedFloorId={isolatedFloorId}
        cutaway={cutaway}
        exploded={exploded && !walkthrough}
        config={deferred}
        selection={selection}
        showRoof={showRoof}
        interactive={interactive && !inside && !panTool}
        onSelect={onSelect}
        onMoveOpening={onMoveOpening}
      />
      <ContextObjects items={context} interactive={interactive && !inside && !panTool} selection={selection} onSelect={onSelect} />
      {assembly && !reduced && !inside && <AssemblyRig replay={assembly.replay} onStage={assembly.onStage} />}
      {showDimensions && !inside && floors.length === 1 && (
        <DimensionOverlay config={deferred} detailed={detailedDimensions} insetRight={insetRight} editable={interactive && !showcase && !panTool} />
      )}
      {!inside && <CameraRig
        widthM={Math.max(...floors.map((f) => f.dimensions.widthM))}
        depthM={Math.max(...floors.map((f) => f.dimensions.depthM))}
        totalHeightM={Math.max(totalH, ...context.map((item) => item.height))}
        buildingHeightM={totalH}
        insetRight={insetRight}
        selection={selection}
        projectId={deferred.id}
        productId={deferred.productId}
        view={view}
        nonce={viewNonce}
        animate={!reduced}
        autoRotate={autoRotate && !reduced}
        framingScale={showcase ? 0.66 : 1}
        enabled={interactive}
        bounds={bounds}
        buildingBounds={buildingBounds}
      />}
      {!inside && interactive && !showcase && <OrientationCube insetRight={insetRight} />}
      {inside && <WalkthroughRig key={walkthrough ? 'walk' : 'stand'} config={deferred} still={!walkthrough} />}
      <SceneReadiness revision={deferred} onReady={onReady} />
    </Canvas>
  )
}
