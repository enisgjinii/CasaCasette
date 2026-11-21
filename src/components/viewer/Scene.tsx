import { SceneReadiness } from './SceneReadiness'
import { Canvas, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { useDeferredValue, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { extensionPlanBounds } from '@/domain/geometry/extension'
import { totalHeight } from '@/domain/geometry/roofs'
import type { Props } from './sceneProps'
import { registerCapture } from '@/lib/capture'
import { usePrefersReducedMotion } from '@/hooks/useMediaQuery'
import { TEXTURE_EVENT } from './textures'
import { BuildingModel } from './BuildingModel'
import { floorConfig, floorPlacements, levelsOf } from '@/domain/building/levels'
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
  measurementDetail = 'essential',
  showRoof = true,
  interactive = true,
  autoRotate = false,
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
    const { widthM: w, depthM: d } = activePlacement.floor.dimensions
    const e = activePlacement.elevationM
    return { position: [-w * 0.35, e + 1.5, d * 0.35] as [number, number, number], target: [w * 0.15, e + 1.1, -d * 0.15] as [number, number, number] }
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
      dpr={[1, 1.75]}
      frameloop={autoRotate ? 'always' : 'demand'}
      camera={{ fov: 32, near: 0.1, far: 200, position: [8, 5, 10] }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      onCreated={(state) => {
        const { gl } = state
        if (import.meta.env.DEV) (window as unknown as { __r3f: unknown }).__r3f = state
        gl.toneMapping = THREE.NeutralToneMapping
        gl.toneMappingExposure = 1.05
        gl.setClearColor(0x000000, 0)
        registerCapture(() => {
          // Render synchronously so the buffer is valid, then composite over white for a clean PNG.
          state.gl.render(state.scene, state.camera)
          const src = state.gl.domElement
          const out = document.createElement('canvas')
          out.width = src.width
          out.height = src.height
          const ctx = out.getContext('2d')
          if (!ctx) return ''
          ctx.fillStyle = '#fff'
          ctx.fillRect(0, 0, out.width, out.height)
          ctx.drawImage(src, 0, 0)
          return out.toDataURL('image/png')
        })
      }}
      onPointerMissed={() => interactive && onSelect(null)}
    >
      <ambientLight intensity={0.7} />
      <hemisphereLight args={['#ffffff', '#e8dccb', 0.9]} />
      <directionalLight
        position={[7, 11, 8]}
        intensity={1.9}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-camera-left={-11}
        shadow-camera-right={11}
        shadow-camera-top={11}
        shadow-camera-bottom={-11}
        shadow-camera-near={1}
        shadow-camera-far={40}
      />
      <Environment resolution={128} frames={1} environmentIntensity={0.9}>
        <Lightformer form="rect" intensity={2.2} position={[0, 6, 6]} scale={[14, 6, 1]} color="#fff6e8" />
        <Lightformer form="rect" intensity={1.2} position={[-8, 3, -2]} rotation-y={Math.PI / 2} scale={[10, 4, 1]} color="#e8f0ff" />
        <Lightformer form="rect" intensity={0.8} position={[8, 2, -6]} rotation-y={-Math.PI / 2} scale={[10, 4, 1]} color="#ffffff" />
      </Environment>

      <TextureWatcher />
      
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
      {showDimensions && !walkthrough && floors.length === 1 && (
        <DimensionOverlay config={deferred} detail={measurementDetail} />
      )}
      <CameraRig
        widthM={Math.max(...floors.map((f) => f.dimensions.widthM))}
        depthM={Math.max(...floors.map((f) => f.dimensions.depthM))}
        totalHeightM={totalH}
        view={view}
        nonce={viewNonce}
        animate={!reduced}
        autoRotate={autoRotate && !reduced}
        enabled={interactive && !walkthrough}
        bounds={bounds}
        interior={interior}
      />
      {walkthrough && <WalkthroughRig config={deferred} />}
      <SceneReadiness revision={deferred} onReady={onReady} />
    </Canvas>
  )
}
