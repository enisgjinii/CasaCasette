import { ScanLine } from 'lucide-react'
import { formatNumber } from '@/lib/format'
import { t } from '@/lib/i18n'
import { useProjectStore } from '@/store/projectStore'
import { measurementDistance } from '@/domain/geometry/measurement'
import { useViewerStore, type MeasurementMode, type SectionAxis } from '@/store/viewerStore'
import { MenuCheck, MenuContent, MenuItem, MenuRadio, MenuRange, MenuRoot, MenuSeparator, MenuSub, MenuTrigger } from '@/components/ui/Menu'

const axes: SectionAxis[] = ['off', 'width', 'depth', 'height']

export function InspectionMenu() {
  const projectId = useProjectStore((state) => state.config.id)
  const { section, setSection, measuring, setMeasuring, measurements, measurementMode, setMeasurementMode, showMeasurements, clearMeasurements, explosion, setExplosion } = useViewerStore()
  const lines = measurements.projectId === projectId ? measurements.lines : []
  return <MenuRoot>
    <MenuTrigger label={t('inspection.title')} className="h-9 w-9 shrink-0 justify-center rounded-full px-0">
      <ScanLine size={16} aria-hidden />
    </MenuTrigger>
    <MenuContent>
      <MenuSub label={t('inspection.cutaway')}>
        <MenuItem onSelect={() => { setSection({ axis: 'off' }); useViewerStore.setState({ showRoof: true }) }}>{t('inspection.restoreModel')}</MenuItem>
        <MenuItem onSelect={() => { setSection({ axis: 'off' }); useViewerStore.setState({ showRoof: false }) }}>{t('inspection.roofRemoved')}</MenuItem>
        {(['front', 'back', 'left', 'right'] as const).map((side) => <MenuItem key={side} onSelect={() => {
          const inverted = side === 'back' || side === 'left'
          setSection({ axis: side === 'left' || side === 'right' ? 'width' : 'depth', position: inverted ? 20 : 80, inverted })
        }}>{t(`cam.${side}`)}</MenuItem>)}
      </MenuSub>
      <MenuRadio value={section.axis} onChange={(axis) => setSection({ axis, position: 50, inverted: false })}
        options={axes.map((value) => ({ value, label: t(`inspection.${value}`) }))} />
      {section.axis !== 'off' && <>
        <MenuRange label={t('inspection.position')} text={`${t('inspection.position')} · ${section.position}%`} value={section.position}
          min={0} max={100} step={5} onChange={(position) => setSection({ position })} />
        <MenuCheck checked={section.inverted} onChange={(inverted) => setSection({ inverted })}>{t('inspection.invert')}</MenuCheck>
        <MenuItem onSelect={() => setSection({ position: 50, inverted: false })}>{t('inspection.reset')}</MenuItem>
      </>}
      <MenuSeparator />
      <MenuRange label={t('arch.exploded')} text={`${t('arch.exploded')} · ${explosion}%`} value={explosion} min={0} max={100} step={5} onChange={setExplosion} />
      {explosion > 0 && <>
        <MenuItem onSelect={() => useViewerStore.getState().requestZoom('fit')}>{t('bar.fit')}</MenuItem>
        <MenuItem onSelect={() => setExplosion(0)}>{t('inspection.reassemble')}</MenuItem>
      </>}
      <MenuSeparator />
      <MenuItem onSelect={() => setMeasuring(!measuring)}>{t(measuring ? 'inspection.stop' : 'inspection.measure')}</MenuItem>
      {lines.length > 0 && <>
        <MenuSub label={t('inspection.measureType')}>
          <MenuRadio<MeasurementMode> value={measurementMode} onChange={setMeasurementMode} options={(['direct', 'horizontal', 'vertical'] as const)
            .map((value) => ({ value, label: t(`inspection.measure.${value}`) }))} />
        </MenuSub>
        <MenuCheck checked={showMeasurements} onChange={(show) => useViewerStore.setState({ showMeasurements: show })}>{t('inspection.showMeasurements')}</MenuCheck>
        {lines.map(({ from, to, id }) => <MenuItem key={id} onSelect={() => clearMeasurements(id)}>
          {t('inspection.remove', { value: formatNumber(measurementDistance(from, to, measurementMode), 2) })}
        </MenuItem>)}
        <MenuItem onSelect={() => clearMeasurements()}>{t('inspection.clear')}</MenuItem>
      </>}
    </MenuContent>
  </MenuRoot>
}

export function MeasurementHint() {
  const projectId = useProjectStore((state) => state.config.id)
  const start = useViewerStore((state) => state.measurements.projectId === projectId && !!state.measurements.start)
  return <div role="status" className="studio-glass rounded-full px-3 py-2 text-xs font-semibold text-ink">
    {t(start ? 'inspection.second' : 'inspection.first')}
  </div>
}
