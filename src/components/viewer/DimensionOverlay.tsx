import { Html, Line } from '@react-three/drei'
import { frontRoofOverhang, roofRise } from '@/domain/geometry/roofs'
import { extensionPlanBounds } from '@/domain/geometry/extension'
import type { Vec3 } from '@/domain/geometry/walls'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { formatNumber } from '@/lib/format'
import type { MeasurementDetail } from '@/store/viewerStore'

const COLOR = '#777873'
const cm = (m: number) => `${formatNumber(m * 100, 0)} cm`

function ExtensionLine({ from, to }: { from: Vec3; to: Vec3 }) {
  return <Line points={[from, to]} color="#a4a49f" lineWidth={0.8} />
}

function Arrowhead({ at, dir }: { at: Vec3; dir: Vec3 }) {
  const len = Math.hypot(...dir) || 1
  const d: Vec3 = [dir[0] / len, dir[1] / len, dir[2] / len]
  // Two short strokes forming a clean, open arrowhead.
  const side: Vec3 = Math.abs(d[1]) > 0.9 ? [0.045, 0, 0] : [0, 0.045, 0]
  const back: Vec3 = [at[0] - d[0] * 0.11, at[1] - d[1] * 0.11, at[2] - d[2] * 0.11]
  return (
    <>
      <Line points={[at, [back[0] + side[0], back[1] + side[1], back[2] + side[2]]]} color={COLOR} lineWidth={1.4} />
      <Line points={[at, [back[0] - side[0], back[1] - side[1], back[2] - side[2]]]} color={COLOR} lineWidth={1.4} />
    </>
  )
}

function Dim({ from, to, label, title }: { from: Vec3; to: Vec3; label: string; title: string }) {
  const mid: Vec3 = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2]
  const dir: Vec3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]]
  return (
    <group>
      <Line points={[from, to]} color={COLOR} lineWidth={1} />
      <Arrowhead at={to} dir={dir} />
      <Arrowhead at={from} dir={[-dir[0], -dir[1], -dir[2]]} />
      <Html position={mid} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
        <span className="dim-label" aria-label={title} title={title}>{label}</span>
      </Html>
    </group>
  )
}

/** Main dimensions stay legible; the detailed mode adds roof and wall measurements. */
export function DimensionOverlay({ config, detail = 'essential' }: { config: CabinConfiguration; detail?: MeasurementDetail }) {
  const { widthM: W, depthM: D, wallHeightM: H } = config.dimensions
  const { overhangM: o, pitchDeg, type } = config.roof
  const rise = roofRise(config)
  const front = frontRoofOverhang(config)
  const off = Math.max(o, front) + 0.5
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
  const total = H + rise
  const detailed = detail === 'detailed'
  return (
    <group>
      <Dim from={[-W / 2, 0.02, zf]} to={[W / 2, 0.02, zf]} label={cm(W)} title={`Width ${cm(W)}`} />
      <Dim from={[xf, 0.02, D / 2]} to={[xf, 0.02, -D / 2]} label={cm(D)} title={`Depth ${cm(D)}`} />
      {!config.extension && (
        <>
          <ExtensionLine from={[-W / 2, 0.02, D / 2 + front]} to={[-W / 2, 0.02, zf]} />
          <ExtensionLine from={[W / 2, 0.02, D / 2 + front]} to={[W / 2, 0.02, zf]} />
          <ExtensionLine from={[W / 2 + o, 0.02, D / 2]} to={[xf, 0.02, D / 2]} />
          <ExtensionLine from={[W / 2 + o, 0.02, -D / 2]} to={[xf, 0.02, -D / 2]} />
        </>
      )}
      <Dim from={[xh, 0, zf + gap]} to={[xh, total, zf + gap]} label={cm(total)} title={`Total height ${cm(total)}`} />
      {detailed && (
        <>
          <Dim from={[xh + 0.9, 0, zf + gap + 0.35]} to={[xh + 0.9, H, zf + gap + 0.35]} label={cm(H)} title={`Wall height ${cm(H)}`} />
          {type === 'gable' && !config.extension && (
            <>
              <Dim from={[-W / 2 - o, H - o * Math.tan((pitchDeg * Math.PI) / 180) + 0.1, zf + 0.3]} to={[0, total + 0.1, zf + 0.3]} label={cm((W / 2 + o) / slope)} title={`Roof slope ${cm((W / 2 + o) / slope)}`} />
              <Dim from={[0, total + 0.1, zf + 0.3]} to={[W / 2 + o, H - o * Math.tan((pitchDeg * Math.PI) / 180) + 0.1, zf + 0.3]} label={cm((W / 2 + o) / slope)} title={`Roof slope ${cm((W / 2 + o) / slope)}`} />
            </>
          )}
          <Html position={[0, total + 0.45, D / 2 + front]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
            <span className="dim-label" title={`Roof pitch ${pitchDeg}°`}>{pitchDeg}°</span>
          </Html>
        </>
      )}
    </group>
  )
}
