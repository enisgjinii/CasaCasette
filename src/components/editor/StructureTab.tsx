import { footprintOrientations, notchLimits, type FootprintShape } from '@/domain/footprint/footprint'
import { frontRoofOverhang, totalHeight } from '@/domain/geometry/roofs'
import { AlertTriangle } from 'lucide-react'
import { SliderRow } from '@/components/ui/SliderRow'
import { Segmented } from '@/components/ui/Segmented'
import { DIMENSION_LIMITS, MAX_NAME_LENGTH, ROOF_LIMITS } from '@/data/limits'
import { ridgeRange } from '@/domain/cabin/operations'
import { CORNER_JOINTS, ROOF_COVERINGS, WALL_IDS, WALL_THICKNESSES_MM } from '@/domain/cabin/types'
import { technicalReviewNeeded } from '@/domain/validation/validate'
import { useEstimate } from '@/hooks/useEstimate'
import { t } from '@/lib/i18n'
import { useProjectStore } from '@/store/projectStore'
import { useViewerStore } from '@/store/viewerStore'
import { ChoiceList, Group, Row } from './inspectorParts'
import { Button } from '@/components/ui/Button'
import { Plus } from 'lucide-react'

const COVERING_SWATCH = { timber: '#e0b27c', 'shingles-red': '#8a3b2c', 'shingles-green': '#3e5b45', 'steel-moro': '#5a4435' } as const
const cm = (m: number) => Math.round(m * 100)

type ShapeChoice = 'rect' | FootprintShape

/** Rectangle / L / T / U outline, cut from the width × depth box. */
function FootprintGroup() {
  const { config } = useEstimate()
  const setFootprint = useProjectStore((s) => s.setFootprint)
  const d = config.dimensions
  const spec = config.footprint
  const shape: ShapeChoice = spec?.shape ?? 'rect'
  const limits = spec ? notchLimits(spec.shape, spec.at, d.widthM, d.depthM) : null
  const choose = (next: ShapeChoice) => {
    if (next === 'rect') return setFootprint(null)
    const at = footprintOrientations(next)[0]!
    const round5 = (v: number) => Math.round(v * 20) / 20
    setFootprint({ shape: next, at, notchXM: round5(d.widthM * 0.3), notchZM: round5(d.depthM * 0.35) })
  }
  return (
    <Group title={t('fp.title')}>
      <Row>
        <Segmented label={t('fp.title')} hideLabel value={shape} onChange={choose} size="sm" options={(['rect', 'l', 't', 'u'] as const).map((s) => ({ value: s, label: t(`fp.${s}`) }))} />
      </Row>
      {spec && limits && (
        <>
          <Row>
            <Segmented label={t('fp.orientation')} value={spec.at} onChange={(at) => setFootprint({ ...spec, at })} size="sm" options={footprintOrientations(spec.shape).map((a) => ({ value: a, label: t(`fp.at.${a}`) }))} />
          </Row>
          <SliderRow label={t('fp.notchX')} unit="cm" min={Math.ceil(limits.x[0] * 100)} max={Math.floor(limits.x[1] * 100)} step={5} value={cm(spec.notchXM)} onChange={(v) => setFootprint({ ...spec, notchXM: v / 100 })} />
          <SliderRow label={t('fp.notchZ')} unit="cm" min={Math.ceil(limits.z[0] * 100)} max={Math.floor(limits.z[1] * 100)} step={5} value={cm(spec.notchZM)} onChange={(v) => setFootprint({ ...spec, notchZM: v / 100 })} />
          <Row><p className="text-xs leading-relaxed text-muted">{t('fp.help')}</p></Row>
        </>
      )}
    </Group>
  )
}

export function StructureTab() {
  const { config } = useEstimate()
  const { setName, setDimension, setWallThickness, setCornerJoint, setRoof, setRidgeHeight, addExtension, updateExtension } = useProjectStore()
  const measurementDetail = useViewerStore((s) => s.measurementDetail)
  const setMeasurementDetail = useViewerStore((s) => s.setMeasurementDetail)
  const notice = useProjectStore((s) => s.notice)
  const d = config.dimensions
  const roof = config.roof
  const ridge = ridgeRange(config)
  const L = DIMENSION_LIMITS

  return (
    <>
      {notice && <p role="status" className="mb-3 rounded-xl bg-warn-soft px-3 py-2 text-xs text-warn">{t(notice.key)}</p>}
      <Group title={t('group.project')}>
        <Row>
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>{t('row.name')}</span>
            <input
              value={config.name}
              maxLength={MAX_NAME_LENGTH}
              onChange={(e) => setName(e.target.value)}
              className="h-9 w-[190px] min-w-0 rounded-[10px] bg-field px-3 text-right text-sm font-bold outline-none focus:bg-white focus:ring-2 focus:ring-primary"
            />
          </label>
        </Row>
      </Group>

      <Group title={t('group.dimensions')}>
        <SliderRow label={t('dim.width')} unit="cm" min={cm(L.widthM.min)} max={cm(L.widthM.max)} step={5} value={cm(d.widthM)} onChange={(v) => setDimension('widthM', v / 100)} />
        <SliderRow label={t('dim.depth')} unit="cm" min={cm(L.depthM.min)} max={cm(L.depthM.max)} step={5} value={cm(d.depthM)} onChange={(v) => setDimension('depthM', v / 100)} />
        <SliderRow label={t('dim.height')} unit="cm" min={cm(L.wallHeightM.min)} max={cm(L.wallHeightM.max)} step={5} value={cm(d.wallHeightM)} onChange={(v) => setDimension('wallHeightM', v / 100)} />
        <Row>
          <Segmented
            label={t('measure.label')}
            value={measurementDetail}
            onChange={setMeasurementDetail}
            options={[
              { value: 'essential', label: t('measure.essential') },
              { value: 'detailed', label: t('measure.detailed') },
            ]}
            size="sm"
          />
        </Row>
      </Group>

      <FootprintGroup />

      <Group title={t('group.walls')}>
        <Row>
          <Segmented label={t('tb.thickness')} hideLabel value={config.wallThicknessMm} onChange={setWallThickness} options={WALL_THICKNESSES_MM.map((mm) => ({ value: mm, label: `${mm} mm` }))} />
        </Row>
        <Row>
          <Segmented label={t('corner.title')} value={config.cornerJoint} onChange={setCornerJoint} options={CORNER_JOINTS.map((j) => ({ value: j, label: t(`corner.${j}`) }))} size="sm" />
        </Row>
        {technicalReviewNeeded(config) && (
          <Row>
            <p role="status" className="flex gap-2 rounded-[10px] bg-warn-soft px-3 py-2 text-xs leading-relaxed text-warn ring-1 ring-warn/30">
              <AlertTriangle size={14} className="mt-[1px] shrink-0" aria-hidden />
              <span><strong>{t('wall.review')}</strong> {t('wall.reviewHint')}</span>
            </p>
          </Row>
        )}
      </Group>

      <Group title={t('group.roof')}>
        <Row>
          <Segmented label={t('roof.type')} hideLabel value={roof.type} onChange={(type) => setRoof({ type })} options={[{ value: 'gable', label: t('roof.gable') }, { value: 'mono', label: t('roof.mono') }]} />
        </Row>
        {roof.type === 'mono' && (
          <Row>
            <Segmented label={t('roof.highSide')} value={roof.highSide} onChange={(highSide) => setRoof({ highSide })} options={WALL_IDS.map((w) => ({ value: w, label: t(`wallName.${w}`) }))} size="sm" />
          </Row>
        )}
        <SliderRow label={t('row.pitch')} unit="°" min={ROOF_LIMITS.pitchDeg.min} max={ROOF_LIMITS.pitchDeg.max} step={1} value={roof.pitchDeg} onChange={(v) => setRoof({ pitchDeg: v })} />
        <SliderRow label={t('row.ridge')} unit="cm" min={Math.ceil(ridge.min * 100)} max={Math.floor(ridge.max * 100)} step={5} value={cm(totalHeight(config))} onChange={(v) => setRidgeHeight(v / 100)} />
        <SliderRow label={t(roof.type === 'gable' && !config.footprint ? 'row.sideRearOverhang' : 'row.overhang')} unit="cm" min={cm(ROOF_LIMITS.overhangM.min)} max={cm(ROOF_LIMITS.overhangM.max)} step={5} value={cm(roof.overhangM)} onChange={(v) => setRoof({ overhangM: v / 100 })} />
        {roof.type === 'gable' && !config.footprint && (
          <SliderRow label={t('row.frontOverhang')} unit="cm" min={0} max={cm(ROOF_LIMITS.overhangM.max)} step={5} value={cm(frontRoofOverhang(config))}
            onChange={(v) => setRoof({ frontOverhangM: v === cm(roof.overhangM) ? undefined : v / 100 })} />
        )}
        <ChoiceList label={t('roof.covering')} value={roof.covering} onChange={(covering) => setRoof({ covering })} options={ROOF_COVERINGS.map((c) => ({ value: c, label: t(`roof.${c}`), swatch: COVERING_SWATCH[c] }))} />
        <Row>
          <div className="w-full rounded-xl bg-primary-soft/50 p-3">
            <p className="text-sm font-semibold">{t('roof.canopy')}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">{t('roof.canopyHelp')}</p>
            {!config.extension ? (
              <Button size="sm" variant="primary" className="mt-3 w-full" icon={<Plus size={15} aria-hidden />} onClick={() => addExtension('veranda')}>
                {t('roof.addCanopy')}
              </Button>
            ) : config.extension.type === 'veranda' ? (
              <>
                <p className="mt-2 text-xs font-medium text-secondary">{t('roof.canopyActive')}</p>
                {(!config.extension.covered || config.extension.roofStyle !== 'lean-to' || config.extension.roofIndependent) && (
                  <Button size="sm" variant="secondary" className="mt-2 w-full" onClick={() => updateExtension({ covered: true, roofStyle: 'lean-to', roofIndependent: false })}>{t('roof.useCanopy')}</Button>
                )}
              </>
            ) : <p className="mt-2 text-xs text-muted">{t('roof.canopyExistingExtension')}</p>}
          </div>
        </Row>
      </Group>
    </>
  )
}
