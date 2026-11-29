import { CONTEXT_ASSETS, contextInstances } from '@/domain/context/context'
import { Ellipsis, Move, Pencil, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { PositionButtons } from './PositionButtons'
import { openingLabel } from '@/data/openingCatalog'
import { hasOpeningSwing, openingSwingKeys } from '@/domain/geometry/openingSwing'
import { validateOpening } from '@/domain/validation/validate'
import { MenuContent, MenuItem, MenuRoot, MenuSeparator, MenuTrigger, MenuRange } from '@/components/ui/Menu'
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
  const { select, removeOpening, removeExtension, removeFurniture, removeContext, duplicateOpening, duplicateFurniture, duplicateContext } = useProjectStore()
  const opening = selection?.kind === 'opening' ? config.openings.find((item) => item.id === selection.id) : undefined
  const swingKeys = opening && hasOpeningSwing(opening) && validateOpening(config, opening).length === 0
    ? openingSwingKeys(config.id, opening) : []
  const viewer = useViewerStore()
  const opened = swingKeys.some((key) => (viewer.openingAngles[key] ?? 0) > 0)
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
    <div role="group" aria-label={title} className="studio-glass anim-fade pointer-events-auto flex max-w-full items-center gap-1 rounded-full py-1 pl-4 pr-1 text-[12px]">
      <span className="min-w-0 pr-2">
        <span className="block truncate font-bold text-ink">{title}</span>
        {detail && <span className="tnum block truncate text-[11px] text-muted">{detail}</span>}
      </span>
      {opening && <div className="hidden sm:flex"><PositionButtons opening={opening} /></div>}
      {swingKeys.length > 0 && <button type="button" aria-pressed={opened} className={action}
        onClick={() => viewer.setOpeningAngles(swingKeys, opened ? 0 : opening?.kind === 'window' ? 45 : 75)}>
        {t(opened ? 'swing.close' : 'swing.open')}
      </button>}
      {(selection.kind === 'opening' || selection.kind === 'furniture' || selection.kind === 'context') &&
        <button type="button" aria-label={t('viewtool.move')} title={t('viewtool.move')} onClick={() => useViewerStore.getState().setViewportTool('move')} className={action}>
          <Move size={14} aria-hidden />
        </button>}
      <MenuRoot>
        <MenuTrigger label={t('swing.actions')} className="size-8 shrink-0 justify-center rounded-full px-0"><Ellipsis size={16} aria-hidden /></MenuTrigger>
        <MenuContent align="end">
          <MenuItem icon={<Pencil size={15} />} onSelect={edit}>{t('hud.edit')}</MenuItem>
          <MenuItem onSelect={() => viewer.requestZoom('focus')}>{t('cam.focus')}</MenuItem>
          {opening && <MenuItem onSelect={() => duplicateOpening(opening.id)}>{t('viewtool.duplicateContext')}</MenuItem>}
          {(selection.kind === 'furniture' || selection.kind === 'context') && <MenuItem onSelect={() => viewer.setViewportTool('rotate')}>{t('viewtool.rotate')}</MenuItem>}
          {selection.kind === 'furniture' && <MenuItem onSelect={() => duplicateFurniture(selection.id)}>{t('viewtool.duplicateContext')}</MenuItem>}
          {selection.kind === 'context' && <MenuItem onSelect={() => duplicateContext(selection.id)}>{t('viewtool.duplicateContext')}</MenuItem>}
          {swingKeys.length > 0 && <>
            <MenuSeparator />
            {swingKeys.map((key, index) => {
              const angle = viewer.openingAngles[key] ?? 0
              const label = t(swingKeys.length === 1 ? 'swing.angle' : index === 0 ? 'swing.upper' : 'swing.lower')
              return <MenuRange key={key} label={label} text={`${label} · ${angle}°`} value={angle} min={0} max={90} step={5}
                onChange={(value) => viewer.setOpeningAngles([key], value)} />
            })}
          </>}
          {remove && <MenuItem icon={<Trash2 size={15} />} onSelect={() => { remove(); select(null) }}>{t('op.remove')}</MenuItem>}
        </MenuContent>
      </MenuRoot>
      <button type="button" aria-label={t('swing.clearSelection')} onClick={() => select(null)} className="grid size-8 place-items-center rounded-full text-muted hover:bg-black/5"><X size={15} aria-hidden /></button>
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
