import { Html, Line } from '@react-three/drei'
import { useMemo } from 'react'
import { frontRoofOverhang, rearRoofOverhang, roofRise } from '@/domain/geometry/roofs'
import { extensionPlanBounds } from '@/domain/geometry/extension'
import type { Vec3 } from '@/domain/geometry/walls'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { formatNumber } from '@/lib/format'
import { t } from '@/lib/i18n'
import { CalloutLayer, type CalloutItem } from './CalloutLayer'
import { framePlan, wallFrame } from '@/domain/geometry/walls'

const COLOR = '#2f3128'
const cm = (m: number) => `${formatNumber(m * 100, 0)} cm`

function ExtensionLine({ from, to }: { from: Vec3; to: Vec3 }) {
  return <Line points={[from, to]} color="#4b4e43" lineWidth={0.8} />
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

function Dim({ from, to, name, value }: { from: Vec3; to: Vec3; name: string; value: number }) {
  const mid: Vec3 = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2]
  const dir: Vec3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]]
  return (
    <group>
      <Line points={[from, to]} color={COLOR} lineWidth={1} />
      <Arrowhead at={to} dir={dir} />
      <Arrowhead at={from} dir={[-dir[0], -dir[1], -dir[2]]} />
      <Html position={mid} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
        <span className="dim-label"><span className="dim-name">{name}</span>{cm(value)}</span>
      </Html>
    </group>
  )
}

/** Three named measurements; the detailed mode adds wall height, roof slope and pitch. */
export function DimensionOverlay({ config, detailed = false, insetRight = 0 }: { config: CabinConfiguration; detailed?: boolean; insetRight?: number }) {
  const { widthM: W, depthM: D, wallHeightM: H } = config.dimensions
  const { overhangM: o, pitchDeg, type } = config.roof
  const front = frontRoofOverhang(config)
  // Dimension lines stand well clear of the eaves, joined back to the corners they measure.
  const off = Math.max(o, front) + 0.95
  // Keep dimensions outside the extension so they never sit on the deck or its roof.
  const bounds = config.extension ? extensionPlanBounds(config, config.extension) : null
  const minX = bounds ? Math.min(-W / 2, bounds.minX) : -W / 2
  const maxX = bounds ? Math.max(W / 2, bounds.maxX) : W / 2
  const maxZ = bounds ? Math.max(D / 2, bounds.maxZ) : D / 2
  const zf = maxZ + off
  const xf = maxX + off
  const xh = minX - off
  const total = H + roofRise(config)
  const items = useMemo<CalloutItem[]>(() => {
    if (!detailed) return []
    const list: CalloutItem[] = config.openings.map((opening) => {
      const frame = wallFrame(opening.wall, W, D)
      const [x, z] = framePlan(frame, opening.offsetM + opening.widthM / 2, 0.04)
      return {
        id: opening.id,
        name: t(opening.kind === 'door' ? 'tag.door' : 'tag.window'),
        value: `${formatNumber(opening.widthM * 100, 0)} × ${cm(opening.heightM)}`,
        anchor: [x, opening.sillHeightM + opening.heightM / 2, z],
        normal: [Math.sin(frame.rotationY), 0, Math.cos(frame.rotationY)],
      }
    })
    list.push({ id: 'wall', name: t('dim.height'), value: cm(H), anchor: [-W / 2, H, D / 2] })
    list.push({ id: 'pitch', name: t('measure.pitch'), value: `${formatNumber(pitchDeg, 0)}°`, anchor: [0, total + 0.05, D / 2 + front] })
    if (type === 'gable' && !config.extension) {
      const slopeRise = (pitchDeg * Math.PI) / 180
      list.push({ id: 'slope', name: t('measure.slope'), value: cm((W / 2 + o) / Math.cos(slopeRise)), anchor: [(W / 2 + o) / 2, (total + H - o * Math.tan(slopeRise)) / 2 + 0.08, D / 2 + front] })
    }
    if (front > 0.05 && !config.extension) {
      list.push({ id: 'overhang', name: t('measure.overhang'), value: cm(front), anchor: [W / 2 + o, H - o * Math.tan((pitchDeg * Math.PI) / 180), D / 2 + front / 2] })
    }
    return list
  }, [detailed, config, W, D, H, o, front, total, pitchDeg, type])
  return (
    <group>
      <Dim from={[-W / 2, 0.02, zf]} to={[W / 2, 0.02, zf]} name={t('dim.width')} value={W} />
      <Dim from={[xf, 0.02, D / 2]} to={[xf, 0.02, -D / 2]} name={t('dim.depth')} value={D} />
      <Dim from={[xh, 0, zf + 0.14]} to={[xh, total, zf + 0.14]} name={t('measure.height')} value={total} />
      {/* Height leaders: from the front-left corner and the ridge out to the vertical dimension. */}
      <ExtensionLine from={[-W / 2, 0, D / 2]} to={[xh, 0, zf + 0.14]} />
      <ExtensionLine from={[0, total, D / 2 + front]} to={[xh, total, zf + 0.14]} />
      {detailed && <CalloutLayer items={items} insetRight={insetRight} box={{ min: [xh - 0.5, 0, -D / 2 - rearRoofOverhang(config)], max: [W / 2 + o, total, zf] }} />}
      {!config.extension && (
        <>
          <ExtensionLine from={[-W / 2, 0.02, D / 2 + front]} to={[-W / 2, 0.02, zf]} />
          <ExtensionLine from={[W / 2, 0.02, D / 2 + front]} to={[W / 2, 0.02, zf]} />
          <ExtensionLine from={[W / 2 + o, 0.02, D / 2]} to={[xf, 0.02, D / 2]} />
          <ExtensionLine from={[W / 2 + o, 0.02, -D / 2]} to={[xf, 0.02, -D / 2]} />
        </>
      )}
    </group>
  )
}
