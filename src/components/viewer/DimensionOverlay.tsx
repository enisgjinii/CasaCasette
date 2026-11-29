import { Html, Line } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useMemo, useState } from 'react'
import { frontRoofOverhang, leftPorchWidth, rearRoofOverhang, roofRise } from '@/domain/geometry/roofs'
import { caravanShelter } from '@/domain/geometry/shelter'
import { extensionPlanBounds } from '@/domain/geometry/extension'
import type { Vec3 } from '@/domain/geometry/walls'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { formatNumber } from '@/lib/format'
import { t } from '@/lib/i18n'
import { CalloutLayer, type CalloutItem } from './CalloutLayer'
import { framePlan, wallFrame, wallLength } from '@/domain/geometry/walls'
import { useProjectStore } from '@/store/projectStore'
import { GUIDE_LAYER } from './viewportSpace'

const COLOR = '#4a5233'
const cm = (m: number) => `${formatNumber(m * 100, 0)} cm`

function ExtensionLine({ from, to }: { from: Vec3; to: Vec3 }) {
  return <Line points={[from, to]} layers-mask={1 << GUIDE_LAYER} color={COLOR} lineWidth={0.8} transparent opacity={0.45} />
}

function EndDot({ at }: { at: Vec3 }) {
  return (
    <mesh position={at} layers-mask={1 << GUIDE_LAYER}>
      <sphereGeometry args={[0.022, 12, 12]} />
      <meshBasicMaterial color={COLOR} toneMapped={false} />
    </mesh>
  )
}

function Dim({ from, to, name, value, onCommit }: { from: Vec3; to: Vec3; name?: string; value: number; onCommit?(m: number): void }) {
  const [editing, setEditing] = useState(false)
  const mid: Vec3 = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2]
  return (
    <group>
      <Line points={[from, to]} layers-mask={1 << GUIDE_LAYER} color={COLOR} lineWidth={1.2} />
      <EndDot at={from} />
      <EndDot at={to} />
      <Html position={mid} center zIndexRange={[10, 0]} style={{ pointerEvents: onCommit ? 'auto' : 'none' }}>
        {editing && onCommit ? <form className="dim-label gap-1" onSubmit={(event) => {
          event.preventDefault()
          const raw = new FormData(event.currentTarget).get('centimetres')
          if (typeof raw === 'string' && raw.trim()) {
            const next = Number(raw.replace(',', '.')) / 100
            if (Number.isFinite(next) && next > 0) onCommit(next)
          }
          setEditing(false)
        }} onKeyDown={(event) => {
          if (event.key === 'Escape') { event.stopPropagation(); setEditing(false) }
        }}>
          <input name="centimetres" inputMode="decimal" aria-label={name} autoFocus onFocus={(event) => event.currentTarget.select()}
            defaultValue={Math.round(value * 100)} className="w-14 rounded bg-field px-1 text-right outline-none focus:ring-2 focus:ring-secondary" />
          <span>cm</span>
        </form> : onCommit ? (
          <button type="button" className="dim-label anim-fade cursor-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-secondary"
            aria-label={`${name ?? ''} · ${cm(value)}`} onClick={() => setEditing(true)}>
            {name && <span className="dim-name">{name}</span>}{cm(value)}
          </button>
        ) : <span className="dim-label anim-fade">{name && <span className="dim-name">{name}</span>}{cm(value)}</span>}
      </Html>
    </group>
  )
}

/** Three named measurements; the detailed mode adds wall height, roof slope and pitch. */
/** Distances from the selected opening to both corners of its wall, drawn just in front of it. */
function Clearances({ config }: { config: CabinConfiguration }) {
  const selection = useProjectStore((s) => s.selection)
  const op = selection?.kind === 'opening' ? config.openings.find((o) => o.id === selection.id) : undefined
  if (!op) return null
  const frame = wallFrame(op.wall, config.dimensions.widthM, config.dimensions.depthM)
  const L = wallLength(config, op.wall)
  const y = op.sillHeightM + op.heightM / 2
  const at = (u: number): Vec3 => {
    const [x, z] = framePlan(frame, u, 0.09)
    return [x, y, z]
  }
  const spans: [number, number][] = [[0, op.offsetM], [op.offsetM + op.widthM, L]]
  return (
    <>
      {spans.filter(([a, b]) => b - a > 0.08).map(([a, b]) => <Dim key={a} from={at(a)} to={at(b)} value={b - a} />)}
    </>
  )
}

export function DimensionOverlay({ config, detailed = false, insetRight = 0, editable = false }: {
  config: CabinConfiguration; detailed?: boolean; insetRight?: number; editable?: boolean
}) {
  const setDimension = useProjectStore((s) => s.setDimension)
  const setRidgeHeight = useProjectStore((s) => s.setRidgeHeight)
  const compact = useThree((s) => s.size.width) - insetRight < 700
  const { widthM: W, depthM: D, wallHeightM: H } = config.dimensions
  const { overhangM: o, pitchDeg, type } = config.roof
  const front = frontRoofOverhang(config)
  // Keep the ground-level labels close to the model when the viewport has little space.
  const off = compact ? 0.18 : Math.max(o, front) + 0.95
  // Keep dimensions outside the extension so they never sit on the deck or its roof.
  const bounds = config.extension ? extensionPlanBounds(config, config.extension) : null
  const minX = Math.min(-W / 2 - leftPorchWidth(config), bounds?.minX ?? 0)
  const maxX = Math.max(W / 2, bounds?.maxX ?? 0, caravanShelter(config)?.maxX ?? 0)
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
      <Clearances config={config} />
      <Dim from={[-W / 2, 0.02, zf]} to={[W / 2, 0.02, zf]} name={t('dim.width')} value={W} onCommit={editable ? (value) => setDimension('widthM', value) : undefined} />
      <Dim from={[xf, 0.02, D / 2]} to={[xf, 0.02, -D / 2]} name={t('dim.depth')} value={D} onCommit={editable ? (value) => setDimension('depthM', value) : undefined} />
      <Dim from={[xh, 0, zf + 0.14]} to={[xh, total, zf + 0.14]} name={t('measure.height')} value={total} onCommit={editable ? setRidgeHeight : undefined} />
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
