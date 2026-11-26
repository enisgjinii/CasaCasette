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
  const interior = (() => {
    const { depthM: d } = activePlacement.floor.dimensions
    const e = activePlacement.elevationM
    // Stand just inside the front wall and look down the cabin, as from the doorway.
    return { position: [0, e + 1.5, d / 2 - 0.06] as [number, number, number], target: [0, e + 1.2, -d / 2] as [number, number, number] }
  })()
  // Frame the camera on everything that is actually visible, extension included.
  useEffect(() => () => registerCapture(null), [])
  const bounds = useMemo(
    () => (deferred.extension ? extensionPlanBounds(deferred, deferred.extension) : undefined),
    [deferred],
  )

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
        gl.toneMappingExposure = 0.95
        gl.setClearColor(0x000000, 0)
        registerCapture(() => {
          // Render synchronously so the buffer is valid, then composite over white for a clean PNG.
          // Export a centred frame, without the on-screen offset for the settings panel.
          const camera = state.get().camera as THREE.PerspectiveCamera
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
      onPointerMissed={() => interactive && onSelect(null)}
    >
      {/* One warm sun for form and shadows; the outdoor HDR supplies sky fill and reflections. */}
      <directionalLight
        position={[6, 9, 7]}
        color="#fff6ea"
        intensity={2.7}
        castShadow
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
      <directionalLight position={[-7, 5, -4]} color="#fff1e2" intensity={1.1} />
      <hemisphereLight args={['#f6f2ea', '#8a7660', 0.6]} />
      {/* Its own boundary: loading the HDR must not suspend, and thereby reset, the whole canvas. */}
      <Suspense fallback={null}>
        <Environment files="/environments/autumn-field-1k.hdr" resolution={256} background={false} environmentIntensity={0.7} />
      </Suspense>
      {!showcase && <Ground />}
      <ContactShadows position={[0, GROUND_Y + 0.004, 0]} scale={16} opacity={0.6} blur={1.8} far={1.4} resolution={512} color="#10120a" />
      <ViewInset right={insetRight} />

      <TextureWatcher />
      {view === 'interior' && <pointLight position={[0, interior.position[1] + 0.25, 0]} color="#ffe6c4" intensity={2.2} distance={8} decay={1.6} />}
      
      <BuildingModel
        isolatedFloorId={isolatedFloorId}
        cutaway={cutaway}
        exploded={exploded && !walkthrough}
        config={deferred}
        selection={selection}
        showRoof={showRoof}
        interactive={interactive && !walkthrough}
        onSelect={onSelect}
        onMoveOpening={onMoveOpening}
      />
      {assembly && !reduced && <AssemblyRig replay={assembly.replay} onStage={assembly.onStage} />}
      {showDimensions && !walkthrough && floors.length === 1 && (
        <DimensionOverlay config={deferred} detailed={detailedDimensions} insetRight={insetRight} />
      )}
      <CameraRig
        widthM={Math.max(...floors.map((f) => f.dimensions.widthM))}
        depthM={Math.max(...floors.map((f) => f.dimensions.depthM))}
        totalHeightM={totalH}
        view={view}
        nonce={viewNonce}
        animate={!reduced}
        autoRotate={autoRotate && !reduced}
        framingScale={showcase ? 0.66 : 1}
        enabled={interactive && !walkthrough}
        bounds={bounds}
        interior={interior}
      />
      {walkthrough && <WalkthroughRig config={deferred} />}
      <SceneReadiness revision={deferred} onReady={onReady} />
    </Canvas>
  )
}
