import { Segmented } from '@/components/ui/Segmented'
import { Toggle } from '@/components/ui/Toggle'
import { FLOOR_THICKNESSES_MM, FRAME_FINISHES, GLASS_TINTS, GLAZINGS, WOOD_TONES } from '@/domain/cabin/types'
import { useEstimate } from '@/hooks/useEstimate'
import { t } from '@/lib/i18n'
import { useProjectStore } from '@/store/projectStore'
import { ChoiceList, Group, Row } from './inspectorParts'

const FRAME_SWATCH = { natural: '#8f6b45', honey: '#a9702d', walnut: '#4f3722', white: '#eeece6', anthracite: '#3a3d40' } as const
const TONE = { natural: '#d9a367', whitewash: '#ebe5d7', honey: '#c98a3c', walnut: '#7a5636', grey: '#9a9893', red: '#904237' } as const

export function FinishesTab() {
  const { config } = useEstimate()
  const { setFinishes, setAccessories } = useProjectStore()
  const f = config.finishes
  const a = config.accessories
  return (
    <>
      <Group title={t('group.tone')}>
        <ChoiceList label={t('fin.tone')} value={f.woodTone} onChange={(woodTone) => setFinishes({ woodTone })} options={WOOD_TONES.map((w) => ({ value: w, label: t(`fin.tone.${w}`), swatch: TONE[w] }))} />
      </Group>
      <Group title={t('group.frames')}>
        <ChoiceList label={t('fin.frame')} value={f.frame} onChange={(frame) => setFinishes({ frame })} options={FRAME_FINISHES.map((x) => ({ value: x, label: t(`fin.frame.${x}`), swatch: FRAME_SWATCH[x] }))} />
        <Row>
          <Segmented label={t('fin.glassTint')} value={f.glassTint} onChange={(glassTint) => setFinishes({ glassTint })} options={GLASS_TINTS.map((x) => ({ value: x, label: t(`fin.glassTint.${x}`) }))} />
        </Row>
      </Group>
      <Group title={t('group.floor')}>
        <Row>
          <Segmented label={t('fin.floor')} hideLabel value={f.floorThicknessMm} onChange={(floorThicknessMm) => setFinishes({ floorThicknessMm })} options={FLOOR_THICKNESSES_MM.map((mm) => ({ value: mm, label: `${mm} mm` }))} />
        </Row>
      </Group>
      <Group title={t('group.glazing')}>
        <ChoiceList label={t('fin.glazing')} value={f.glazing} onChange={(glazing) => setFinishes({ glazing })} options={GLAZINGS.map((g) => ({ value: g, label: t(`fin.glazing.${g}`) }))} />
      </Group>
      <Group title={t('group.assembly')}>
        <Toggle label={t('acc.woodTreatment')} checked={a.woodTreatment} onChange={(woodTreatment) => setAccessories({ woodTreatment })} />
        <Toggle label={t('acc.gutters')} checked={a.gutters} onChange={(gutters) => setAccessories({ gutters })} />
        <Toggle label={t('acc.installation')} checked={a.installation} onChange={(installation) => setAccessories({ installation })} />
      </Group>
    </>
  )
}
