import { Button } from '@/components/ui/Button'
import { CONTEXT_ASSETS, contextInstances } from '@/domain/context/context'
import { useProjectStore } from '@/store/projectStore'
import { useViewerStore } from '@/store/viewerStore'
import { t } from '@/lib/i18n'
import { Group, Row } from './inspectorParts'

export function ContextInspector({ id }: { id: string }) {
  const config = useProjectStore((s) => s.config)
  const item = contextInstances(config).find((instance) => instance.id === id)
  if (!item) return null
  const { updateContext, duplicateContext, removeContext, resetContext } = useProjectStore.getState()
  const asset = CONTEXT_ASSETS[item.asset]
  const change: (value: Parameters<typeof updateContext>[1]) => void = (value) => {
    if (!updateContext(id, value)) useViewerStore.getState().setToast(t('viewtool.invalidContext'))
  }
  const selectStyle = 'rounded-md bg-field px-2 py-1.5 text-sm text-ink'
  return <Group title={t('viewtool.contextTitle')}>
    <Row><label className="flex w-full flex-col gap-1 text-xs text-muted">
      {t('viewtool.replaceContext')}
      <select className={selectStyle} value={item.asset} onChange={(event) => change({ asset: event.currentTarget.value as typeof item.asset })}>
        {(Object.keys(CONTEXT_ASSETS) as (keyof typeof CONTEXT_ASSETS)[])
          .filter((key) => CONTEXT_ASSETS[key].category === asset.category)
          .map((key) => <option key={key} value={key}>{CONTEXT_ASSETS[key].name}</option>)}
      </select>
    </label></Row>
    <Row><div className="grid w-full grid-cols-2 gap-2">
      {(['x', 'z'] as const).map((axis) => <label key={axis} className="flex min-w-0 flex-col gap-1 text-xs text-muted">
        {t(axis === 'x' ? 'viewtool.positionX' : 'viewtool.positionZ')} (cm)
        <input key={item[axis]} type="number" min={-1500} max={1500} step={1} defaultValue={Math.round(item[axis] * 100)} className={selectStyle}
          onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur() }}
          onBlur={(event) => {
            if (event.currentTarget.value.trim()) change({ [axis]: Number(event.currentTarget.value) / 100 })
            const saved = contextInstances(useProjectStore.getState().config).find((candidate) => candidate.id === id)
            if (saved) event.currentTarget.value = String(Math.round(saved[axis] * 100))
          }} />
      </label>)}
    </div></Row>
    <Row><label className="flex w-full items-center justify-between gap-2 text-xs text-muted">
      {t('viewtool.rotateContext')}
      <select className={selectStyle} value={item.facing}
        onChange={(event) => change({ facing: Number(event.currentTarget.value) as typeof item.facing })}>
        {[0, 90, 180, 270].map((angle) => <option key={angle} value={angle}>{angle}°</option>)}
      </select>
    </label></Row>
    <Row><div className="flex flex-wrap gap-1.5">
      <Button size="sm" variant="secondary" onClick={() => change({ hidden: !item.hidden })}>{t(item.hidden ? 'viewtool.showObject' : 'viewtool.hideObject')}</Button>
      <Button size="sm" variant="secondary" onClick={() => duplicateContext(id)}>{t('viewtool.duplicateContext')}</Button>
      <Button size="sm" variant="secondary" onClick={() => removeContext(id)}>{t('viewtool.removeContext')}</Button>
      {config.contextObjects && <Button size="sm" variant="secondary" onClick={resetContext}>{t('viewtool.resetContext')}</Button>}
    </div></Row>
  </Group>
}
