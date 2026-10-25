import { useViewerStore } from '@/store/viewerStore'
import { useState } from 'react'
import { levelsOf, MAX_FLOORS } from '@/domain/building/levels'
import { t, type TranslationKey } from '@/lib/i18n'
import { useProjectStore } from '@/store/projectStore'
import { ConfirmDialog } from '@/components/ui/Dialog'
import { SliderRow } from '@/components/ui/SliderRow'
import { Group, Row } from './inspectorParts'

export const floorLabel = (name: string, index: number) => name || t(`floors.level${index}` as TranslationKey)

export function FloorManager() {
  const { config, switchFloor, addFloor } = useProjectStore()
  const building = levelsOf(config)
  const viewer = useViewerStore()
  return <nav aria-label={t('floors.title')} className="z-20 flex shrink-0 items-center gap-2 overflow-x-auto border-b border-black/5 bg-white/75 px-3 py-2">
    <div className="flex gap-1 rounded-xl bg-black/5 p-1" role="group" aria-label={t('floors.title')}>
      {building.floors.map((floor, index) => <button key={floor.id} type="button" aria-pressed={floor.id === building.activeFloorId}
        onKeyDown={(e) => {
          const offset = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
          const next = e.key === 'Home' ? 0 : e.key === 'End' ? building.floors.length - 1 : offset ? (index + offset + building.floors.length) % building.floors.length : null
          if (next === null) return
          e.preventDefault()
          switchFloor(building.floors[next]!.id)
          e.currentTarget.parentElement?.querySelectorAll('button')[next]?.focus()
        }}
        onClick={() => switchFloor(floor.id)} className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-primary ${floor.id === building.activeFloorId ? 'bg-white shadow-sm' : 'text-muted hover:bg-white/60'}`}>
        {floorLabel(floor.name, index)}
      </button>)}
    </div>
    <button type="button" disabled={building.floors.length >= MAX_FLOORS} onClick={() => addFloor()} className="shrink-0 rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-30">+ {t('floors.add')}</button>
    <button className="shrink-0 rounded-lg px-3 py-2 text-xs font-semibold" aria-pressed={viewer.cutaway} onClick={() => viewer.setCutaway(!viewer.cutaway)}>{t('arch.cutaway')}</button>
    <button className="shrink-0 rounded-lg px-3 py-2 text-xs font-semibold" aria-pressed={viewer.exploded} onClick={() => viewer.setExploded(!viewer.exploded)}>{t('arch.exploded')}</button>
    <button className="ml-auto shrink-0 rounded-lg px-3 py-2 text-xs font-semibold" aria-pressed={viewer.isolateFloor} onClick={() => viewer.setIsolateFloor(!viewer.isolateFloor)}>{t(viewer.isolateFloor ? 'arch.showAll' : 'arch.isolate')}</button>
  </nav>
}

export function FloorProperties() {
  const { config, updateFloor, addFloor, removeFloor } = useProjectStore()
  const building = levelsOf(config)
  const floor = building.floors.find((f) => f.id === building.activeFloorId)!
  const index = building.floors.indexOf(floor)
  const [deleting, setDeleting] = useState(false)
  return <Group title={t('floors.title')}>
    <Row><label className="flex items-center justify-between gap-3 text-sm">{t('floors.name')}
      <input className="h-9 w-44 min-w-0 rounded-lg bg-field px-2" aria-label={t('floors.name')} value={floor.name} placeholder={floorLabel('', index)} maxLength={80} onChange={(e) => updateFloor(floor.id, { name: e.target.value })} />
    </label></Row>
    {index > 0 && <SliderRow label={t('floors.slab')} unit="cm" min={8} max={50} step={1} value={Math.round(floor.slabThicknessM * 100)} onChange={(v) => updateFloor(floor.id, { slabThicknessM: v / 100 })} />}
    <Row><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={floor.visible} onChange={(e) => updateFloor(floor.id, { visible: e.target.checked })} />{t('floors.visible')}</label></Row>
    <Row><div className="flex flex-wrap gap-2 text-xs font-semibold">
      <button className="rounded-lg bg-field px-3 py-2 disabled:opacity-30" disabled={building.floors.length >= MAX_FLOORS} onClick={() => addFloor(true)}>{t('floors.duplicate')}</button>
      <button className="rounded-lg bg-field px-3 py-2 disabled:opacity-30" disabled={building.floors.length < 2} onClick={() => setDeleting(true)}>{t('floors.remove')}</button>
    </div></Row>
    {building.floors.length > 1 && <p className="px-1 text-xs leading-relaxed text-muted">{t('floors.concept')}</p>}
    <ConfirmDialog open={deleting} onOpenChange={setDeleting} title={t('floors.remove')} description={t('floors.removeBody')} confirmLabel={t('floors.remove')} danger onConfirm={() => { removeFloor(floor.id); setDeleting(false) }} />
  </Group>
}
