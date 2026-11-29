import { CONTEXT_ASSETS, contextPlacements } from '@/domain/context/context'
import { hasOpeningSwing, openingSwingKeys } from '@/domain/geometry/openingSwing'
import { validateOpening } from '@/domain/validation/validate'
import { useProjectStore } from '@/store/projectStore'
import { InspectionMenu } from './InspectionMenu'
import { SceneLightMenu } from './SceneLightMenu'
import { SceneHierarchy } from './SceneHierarchy'
import { Hand, MousePointer2, Move, RotateCw, ChevronDown, Ellipsis, Footprints, Maximize, RotateCcw, Sparkles, ZoomIn, ZoomOut } from 'lucide-react'
import type { ReactNode } from 'react'
import { MenuCheck, MenuContent, MenuItem, MenuRadio, MenuRoot, MenuSeparator, MenuSub, MenuTrigger } from '@/components/ui/Menu'
import { cn } from '@/lib/cn'
import { t } from '@/lib/i18n'
import { useViewerStore, type Projection, type RotationSnap, type TranslationSnap, type ViewPreset } from '@/store/viewerStore'

type Measures = 'off' | 'main' | 'all'

const button = 'flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full px-3 text-[12.5px] font-bold text-ink transition-[color,background-color,transform] duration-200 hover:bg-black/5 active:scale-95 aria-pressed:bg-deep aria-pressed:text-paper'
const Divider = () => <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-line" />

function IconButton({ label, onClick, pressed, children }: { label: string; onClick(): void; pressed?: boolean; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} aria-pressed={pressed} onClick={onClick} className={cn(button, 'w-9 px-0')}>
      {children}
    </button>
  )
}

/** Every control that changes how the model is looked at, in one labelled bar. */
export function ViewBar({ onReplay }: { onReplay?(): void }) {
  const projectId = useProjectStore((s) => s.config.id)
  const viewer = useViewerStore()
  const arrangement = useProjectStore((s) => s.config.contextObjects)
  const config = useProjectStore((s) => s.config)
  const selection = useProjectStore((s) => s.selection)
  const three = viewer.mode === '3d'
  const swingingDoors = config.openings.filter((item) => hasOpeningSwing(item) && !validateOpening(config, item).length)
  const doorKeys = swingingDoors.flatMap((item) => openingSwingKeys(config.id, item))
  const hasContext = useProjectStore((s) => s.config.contextObjects !== undefined || contextPlacements(s.config).length > 0)
  const views: { value: ViewPreset; label: string }[] = [
    { value: 'catalogue', label: t('cam.catalogue') },
    { value: 'iso', label: t('cam.iso') },
    { value: 'top', label: t('arch.top') },
    { value: 'front', label: t('cam.front') },
    { value: 'back', label: t('cam.back') },
    { value: 'left', label: t('cam.left') },
    { value: 'right', label: t('cam.right') },
    ...(config.carport || config.openFront ? [] : [{ value: 'interior' as const, label: t('cam.interior') }]),
  ]
  const measures: Measures = !viewer.showDimensions ? 'off' : viewer.detailedDimensions ? 'all' : 'main'
  const setMeasures = (value: Measures) =>
    useViewerStore.setState({ showDimensions: value !== 'off', detailedDimensions: value === 'all' })

  return (
    <div role="toolbar" aria-label={t('cam.label')} className="studio-glass pointer-events-auto flex max-w-full items-center gap-0.5 rounded-full p-1">
      {three && (
        <>
          <MenuRoot>
            <MenuTrigger label={t('cam.label')} className="h-9 shrink-0 gap-1.5 rounded-full px-3 text-[12.5px]">
              <span className="hidden sm:inline">{views.find((v) => v.value === viewer.view)?.label}</span>
              <ChevronDown size={14} aria-hidden />
            </MenuTrigger>
            <MenuContent>
              <MenuRadio<ViewPreset> value={viewer.view} onChange={viewer.setView} options={views} />
              <MenuSeparator />
              {viewer.view !== 'interior' && <>
                <MenuRadio<Projection> value={viewer.projection} onChange={viewer.setProjection} options={[
                  { value: 'perspective', label: t('cam.perspective') },
                  { value: 'orthographic', label: t('cam.orthographic') },
                ]} />
                <MenuSeparator />
                {arrangement?.filter((item) => item.hidden).map((item) =>
                  <MenuItem key={item.id} onSelect={() => {
                    if (!useProjectStore.getState().updateContext(item.id, { hidden: false })) viewer.setToast(t('viewtool.invalidContext'))
                  }}>{t('viewtool.showObject')} · {CONTEXT_ASSETS[item.asset].name}</MenuItem>
                )}
                {hasContext && <MenuItem onSelect={() => useProjectStore.getState().resetContext()}>{t('viewtool.resetContext')}</MenuItem>}
                <MenuItem onSelect={() => viewer.requestZoom('fit-building')}>{t('cam.fitBuilding')}</MenuItem>
                {doorKeys.length > 0 && <>
                  <MenuItem onSelect={() => viewer.setOpeningAngles(doorKeys, 75)}>{t('swing.openAll')}</MenuItem>
                  <MenuItem onSelect={() => viewer.setOpeningAngles(doorKeys, 0)}>{t('swing.closeAll')}</MenuItem>
                </>}
                {selection && <MenuItem onSelect={() => viewer.requestZoom('focus')}>{t('cam.focus')}</MenuItem>}
              </>}
              <MenuItem icon={<RotateCcw size={15} />} onSelect={() => viewer.setView('iso')}>{t('viewbar.recentre')}</MenuItem>
              {viewer.view !== 'interior' && <MenuItem onSelect={() => viewer.setPresenting(true)}>{t('present.title')}</MenuItem>}
              {onReplay && viewer.view !== 'interior' && <MenuItem icon={<Sparkles size={15} />} onSelect={onReplay}>{t('welcome.build.replay')}</MenuItem>}
            </MenuContent>
          </MenuRoot>
          {viewer.view !== 'interior' && <MenuRoot>
            <MenuTrigger label={t('viewtool.tools')} className="h-9 w-9 shrink-0 justify-center rounded-full px-0">
              {viewer.viewportTool === 'pan' ? <Hand size={16} /> : viewer.viewportTool === 'move' ? <Move size={16} /> : viewer.viewportTool === 'rotate' ? <RotateCw size={16} /> : <MousePointer2 size={16} />}
            </MenuTrigger>
            <MenuContent>
              <MenuRadio value={viewer.viewportTool} onChange={viewer.setViewportTool} options={[
                { value: 'select', label: t('viewtool.select') },
                { value: 'move', label: t('viewtool.move') },
                { value: 'rotate', label: t('viewtool.rotate') },
                { value: 'pan', label: t('viewtool.pan') },
              ]} />
              <MenuSeparator />
              <MenuSub label={t('viewtool.translationSnap')}>
                <MenuRadio<TranslationSnap> value={viewer.translationSnap} onChange={viewer.setTranslationSnap}
                  options={(['0', '1', '5', '10', '25'] as const).map((value) => ({
                    value, label: value === '0' ? t('viewtool.rotationFree') : t('viewtool.translationStep', { cm: Number(value) }),
                  }))} />
              </MenuSub>
              <MenuSub label={t('viewtool.rotationSnap')}>
              <MenuRadio<RotationSnap> value={viewer.rotationSnap} onChange={viewer.setRotationSnap}
                options={(['0', '5', '15', '45', '90'] as RotationSnap[]).map((value) => ({
                  value, label: value === '0' ? t('viewtool.rotationFree') : t('viewtool.rotationStep', { degrees: Number(value) }),
                }))} />
              </MenuSub>
            </MenuContent>
          </MenuRoot>}
          <SceneLightMenu />
          {viewer.view !== 'interior' && <InspectionMenu />}
          {viewer.view !== 'interior' && <SceneHierarchy key={projectId} />}
        </>
      )}

      {!three && <IconButton label={t('bar.zoomOut')} onClick={() => viewer.requestZoom('out')}><ZoomOut size={17} aria-hidden /></IconButton>}
      <IconButton label={t('bar.fit')} onClick={() => viewer.requestZoom('fit')}><Maximize size={15} aria-hidden /></IconButton>
      {!three && <IconButton label={t('bar.zoomIn')} onClick={() => viewer.requestZoom('in')}><ZoomIn size={17} aria-hidden /></IconButton>}

      {three && <>
        <Divider />
        <MenuRoot>
          <MenuTrigger label={t('viewbar.display')} className="h-9 w-9 shrink-0 justify-center rounded-full px-0">
            <Ellipsis size={17} aria-hidden />
          </MenuTrigger>
          <MenuContent align="end">
            {viewer.view !== 'interior' && !config.carport && !config.openFront && (
              <MenuItem icon={<Footprints size={15} />} onSelect={() => viewer.setWalkthrough(true)}>{t('walk.start')}</MenuItem>
            )}
            <MenuItem icon={<ZoomOut size={15} />} onSelect={() => viewer.requestZoom('out')}>{t('bar.zoomOut')}</MenuItem>
            <MenuItem icon={<ZoomIn size={15} />} onSelect={() => viewer.requestZoom('in')}>{t('bar.zoomIn')}</MenuItem>
            <MenuSeparator />
            <MenuSub label={t('viewbar.sizes')}>
              <MenuRadio<Measures> value={measures} onChange={setMeasures} options={(['off', 'main', 'all'] as const)
                .map((value) => ({ value, label: t(`viewbar.${value}`) }))} />
            </MenuSub>
            <MenuCheck checked={viewer.showRoof} onChange={() => viewer.toggle('showRoof')}>{t('viewmenu.roof')}</MenuCheck>
            {hasContext && <MenuCheck checked={viewer.showContext} onChange={() => viewer.toggle('showContext')}>{t('viewmenu.context')}</MenuCheck>}
            <MenuCheck checked={viewer.animations} onChange={viewer.toggleAnimations}>{t('viewbar.animations')}</MenuCheck>
          </MenuContent>
        </MenuRoot>
      </>}
    </div>
  )
}
