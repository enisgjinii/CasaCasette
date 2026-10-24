import { Html, Line } from '@react-three/drei'
import { roofRise } from '@/domain/geometry/roofs'
import { extensionPlanBounds } from '@/domain/geometry/extension'
import type { Vec3 } from '@/domain/geometry/walls'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { formatNumber } from '@/lib/format'

const COLOR = '#4a4a48'
const cm = (m: number) => formatNumber(m * 100, 0)

function Arrowhead({ at, dir }: { at: Vec3; dir: Vec3 }) {
  const len = Math.hypot(...dir) || 1
  const d: Vec3 = [dir[0] / len, dir[1] / len, dir[2] / len]
  // Two short strokes forming a ">" pointing along `dir`.
  const side: Vec3 = Math.abs(d[1]) > 0.9 ? [0.07, 0, 0] : [0, 0.07, 0]
  const back: Vec3 = [at[0] - d[0] * 0.16, at[1] - d[1] * 0.16, at[2] - d[2] * 0.16]
  return (
    <>
      <Line points={[at, [back[0] + side[0], back[1] + side[1], back[2] + side[2]]]} color={COLOR} lineWidth={1.4} />
      <Line points={[at, [back[0] - side[0], back[1] - side[1], back[2] - side[2]]]} color={COLOR} lineWidth={1.4} />
    </>
  )
}

function Dim({ from, to, label }: { from: Vec3; to: Vec3; label: string }) {
  const mid: Vec3 = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2]
  const dir: Vec3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]]
  return (
    <group>
      <Line points={[from, to]} color={COLOR} lineWidth={1.2} />
      <Arrowhead at={to} dir={dir} />
      <Arrowhead at={from} dir={[-dir[0], -dir[1], -dir[2]]} />
      <Html position={mid} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
        <span className="dim-label">{label}</span>
      </Html>
    </group>
  )
}

/** CAD-style dimension lines in centimetres: width, depth, wall height, ridge height, rafter lengths and pitch. */
export function DimensionOverlay({ config }: { config: CabinConfiguration }) {
  const { widthM: W, depthM: D, wallHeightM: H } = config.dimensions
  const { overhangM: o, pitchDeg, type } = config.roof
  const rise = roofRise(config)
  const off = o + 0.5
  // Keep dimensions outside the extension so they never sit on the deck or its roof.
  const bounds = config.extension ? extensionPlanBounds(config, config.extension) : null
  const minX = bounds ? Math.min(-W / 2, bounds.minX) : -W / 2
  const maxX = bounds ? Math.max(W / 2, bounds.maxX) : W / 2
  const maxZ = bounds ? Math.max(D / 2, bounds.maxZ) : D / 2
  const zf = maxZ + off
  const xf = maxX + off
  const xh = minX - off
  const slope = Math.cos((pitchDeg * Math.PI) / 180)
  const gap = 0.14
  return (
    <group>
      <Dim from={[-W / 2, 0.02, zf]} to={[W / 2, 0.02, zf]} label={cm(W)} />
      <Dim from={[xf, 0.02, D / 2]} to={[xf, 0.02, -D / 2]} label={cm(D)} />
      <Dim from={[xh, 0, zf + gap]} to={[xh, H, zf + gap]} label={cm(H)} />
      {type === 'gable' && (
        <>
          {/* With an extension the ridge height moves to the side, clear of the veranda roof. */}
          <Dim
            from={config.extension ? [xh - 0.55, 0, zf + gap] : [0, 0, zf + gap]}
            to={config.extension ? [xh - 0.55, H + rise, zf + gap] : [0, H + rise, zf + gap]}
            label={cm(H + rise)}
          />
          {!config.extension && (
            <>
              <Dim from={[-W / 2 - o, H - o * Math.tan((pitchDeg * Math.PI) / 180) + 0.1, zf + 0.3]} to={[0, H + rise + 0.1, zf + 0.3]} label={cm((W / 2 + o) / slope)} />
              <Dim from={[0, H + rise + 0.1, zf + 0.3]} to={[W / 2 + o, H - o * Math.tan((pitchDeg * Math.PI) / 180) + 0.1, zf + 0.3]} label={cm((W / 2 + o) / slope)} />
            </>
          )}
        </>
      )}
      <Html position={[0, H + rise + 0.45, D / 2 + o]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
        <span className="dim-label">{pitchDeg}°</span>
      </Html>
    </group>
  )
}
