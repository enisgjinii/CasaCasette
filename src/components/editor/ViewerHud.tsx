import { CONTEXT_ASSETS, contextInstances } from '@/domain/context/context'
import { Move, Pencil, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { PositionButtons } from './PositionButtons'
import { openingLabel } from '@/data/openingCatalog'
import { formatNumber } from '@/lib/format'
import { t } from '@/lib/i18n'
import { useProjectStore } from '@/store/projectStore'
import { useViewerStore } from '@/store/viewerStore'

const cm = (m: number) => formatNumber(m * 100, 0)
const HINT_KEY = 'casa.viewerHint'
const action = 'flex h-8 items-center gap-1.5 rounded-full px-3 font-bold transition-colors hover:bg-black/5'

/** What is selected in the 3D view, with the two things people do next: edit it or remove it. */
export function SelectionCard() {
  const selection = useProjectStore((s) => s.selection)
  const config = useProjectStore((s) => s.config)
  const { select, removeOpening, removeExtension, removeFurniture, removeContext } = useProjectStore()
  if (!selection) return null

  let title: string
  let detail = ''
  let remove: (() => void) | undefined
  if (selection.kind === 'opening') {
    const o = config.openings.find((x) => x.id === selection.id)
    if (!o) return null
    title = openingLabel(o.variant)
    detail = `${cm(o.widthM)} × ${cm(o.heightM)} cm · ${t(`wallName.${o.wall}`)}`
    remove = () => removeOpening(o.id)
  } else if (selection.kind === 'wall') {
    title = t(`wallName.${selection.wall}Long`)
    const length = selection.wall === 'front' || selection.wall === 'back' ? config.dimensions.widthM : config.dimensions.depthM
    detail = `${cm(length)} × ${cm(config.dimensions.wallHeightM)} cm · ${config.wallThicknessMm} mm`
  } else if (selection.kind === 'extension') {
    if (!config.extension) return null
    title = t('insp.extension')
    detail = `${cm(config.extension.widthM)} × ${cm(config.extension.depthM)} cm`
    remove = removeExtension
  } else if (selection.kind === 'furniture') {
    const item = config.furniture?.find((f) => f.id === selection.id)
    if (!item) return null
    title = t(`furniture.${item.kind}` as Parameters<typeof t>[0])
    remove = () => removeFurniture(item.id)
  } else if (selection.kind === 'context') {
    const item = contextInstances(config).find((candidate) => candidate.id === selection.id)
    if (!item) return null
    title = CONTEXT_ASSETS[item.asset].name
    remove = () => removeContext(item.id)
  } else return null

  const edit = () => {
    const tab = selection.kind === 'extension' ? 'extension' : selection.kind === 'furniture' ? 'interior' : 'elements'
    useViewerStore.setState({ tab, inspectorOpen: true })
  }

  return (
    <div role="status" className="studio-glass anim-fade pointer-events-auto flex max-w-full items-center gap-1 rounded-full py-1 pl-4 pr-1 text-[12px]">
      <span className="min-w-0 pr-2">
        <span className="block truncate font-bold text-ink">{title}</span>
        {detail && <span className="tnum block truncate text-[11px] text-muted">{detail}</span>}
      </span>
      {selection.kind === 'opening' && config.openings.filter((o) => o.id === selection.id).map((o) => <PositionButtons key={o.id} opening={o} />)}
      {(selection.kind === 'opening' || selection.kind === 'furniture' || selection.kind === 'context') &&
        <button type="button" aria-label={t('viewtool.move')} title={t('viewtool.move')} onClick={() => useViewerStore.getState().setViewportTool('move')} className={action}>
          <Move size={14} aria-hidden />
        </button>}
      <button type="button" onClick={edit} className={`${action} text-secondary`}><Pencil size={14} aria-hidden />{t('hud.edit')}</button>
      {remove && <button type="button" onClick={() => { remove(); select(null) }} className={`${action} text-danger`}><Trash2 size={14} aria-hidden />{t('op.remove')}</button>}
      <button type="button" aria-label={t('common.close')} onClick={() => select(null)} className="grid size-8 place-items-center rounded-full text-muted hover:bg-black/5"><X size={15} aria-hidden /></button>
    </div>
  )
}

/** One-time reminder of how to move around; stays dismissed in this browser. */
export function ViewerHint() {
  const [open, setOpen] = useState(() => {
    try { return window.localStorage.getItem(HINT_KEY) !== 'seen' } catch { return true }
  })
  if (!open) return null
  const dismiss = () => {
    try { window.localStorage.setItem(HINT_KEY, 'seen') } catch { /* shown again next visit */ }
    setOpen(false)
  }
  return (
    <div className="studio-glass pointer-events-auto flex items-center gap-2 rounded-full py-1 pl-4 pr-1 text-[12px] text-muted">
      <span>{t('hud.hint')}</span>
      <button type="button" onClick={dismiss} className={`${action} text-secondary`}>{t('hud.gotIt')}</button>
    </div>
  )
}
