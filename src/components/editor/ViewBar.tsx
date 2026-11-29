import { CONTEXT_ASSETS, contextPlacements } from '@/domain/context/context'
import { useProjectStore } from '@/store/projectStore'
import { Hand, MousePointer2, Move, RotateCw, Armchair, ChevronDown, Footprints, House, Maximize, RotateCcw, Sparkles, ZoomIn, ZoomOut, Sun } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'
import { MenuCheck, MenuContent, MenuItem, MenuRadio, MenuRoot, MenuSeparator, MenuTrigger } from '@/components/ui/Menu'
import { cn } from '@/lib/cn'
import { t } from '@/lib/i18n'
import { DEFAULT_SCENE_PRESENTATION, useViewerStore, type Projection, type ViewPreset } from '@/store/viewerStore'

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
  const viewer = useViewerStore()
  const arrangement = useProjectStore((s) => s.config.contextObjects)
  const selection = useProjectStore((s) => s.selection)
  const three = viewer.mode === '3d'
  const reduced = useReducedMotion() || !viewer.animations
  const hasContext = useProjectStore((s) => s.config.contextObjects !== undefined || contextPlacements(s.config).length > 0)
  const views: { value: ViewPreset; label: string }[] = [
    { value: 'catalogue', label: t('cam.catalogue') },
    { value: 'iso', label: t('cam.iso') },
    { value: 'top', label: t('arch.top') },
    { value: 'front', label: t('cam.front') },
    { value: 'back', label: t('cam.back') },
    { value: 'left', label: t('cam.left') },
    { value: 'right', label: t('cam.right') },
    { value: 'interior', label: t('cam.interior') },
  ]
  const measures: Measures = !viewer.showDimensions ? 'off' : viewer.detailedDimensions ? 'all' : 'main'
  const setMeasures = (value: Measures) =>
    useViewerStore.setState({ showDimensions: value !== 'off', detailedDimensions: value === 'all' })
  const lighting = viewer.presentation
  const updateScenePresentation = viewer.setPresentation

  return (
    <div role="toolbar" aria-label={t('cam.label')} className="studio-glass pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full p-1 [scrollbar-width:none]">
      {three && (
        <>
          <MenuRoot>
            <MenuTrigger label={t('cam.label')} className="h-9 shrink-0 gap-1.5 rounded-full px-3 text-[12.5px]">
              <span className="text-muted">{t('viewbar.view')}</span>
              {views.find((v) => v.value === viewer.view)?.label}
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
                {selection && <MenuItem onSelect={() => viewer.requestZoom('focus')}>{t('cam.focus')}</MenuItem>}
              </>}
              <MenuItem icon={<RotateCcw size={15} />} onSelect={() => viewer.setView('iso')}>{t('viewbar.recentre')}</MenuItem>
              {onReplay && <MenuItem icon={<Sparkles size={15} />} onSelect={onReplay}>{t('welcome.build.replay')}</MenuItem>}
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
            </MenuContent>
          </MenuRoot>}
          <MenuRoot>
            <MenuTrigger label={t('scene.environment')} className="h-9 w-9 shrink-0 justify-center rounded-full px-0"><Sun size={16} aria-hidden /></MenuTrigger>
            <MenuContent>
              <MenuRadio value={lighting.environment} onChange={(environment) => updateScenePresentation({ ...lighting, environment })} options={[
                { value: 'garden', label: t('scene.garden') },
                { value: 'studio', label: t('scene.studio') },
                { value: 'evening', label: t('scene.evening') },
              ]} />
              <MenuSeparator />
              <MenuCheck checked={lighting.shadows} onChange={(shadows) => updateScenePresentation({ ...lighting, shadows })}>{t('scene.shadows')}</MenuCheck>
              <div className="px-3 py-2">
                <label htmlFor="scene-exposure" className="mb-1 flex justify-between text-xs text-muted"><span>{t('scene.exposure')}</span><span>{lighting.exposure.toFixed(2)}</span></label>
                <input id="scene-exposure" type="range" min="0.65" max="1.25" step="0.05" value={lighting.exposure} onChange={(event) => updateScenePresentation({ ...lighting, exposure: Number(event.currentTarget.value) })} className="w-full accent-secondary" />
              </div>
              <MenuItem onSelect={() => updateScenePresentation(DEFAULT_SCENE_PRESENTATION)}>{t('scene.reset')}</MenuItem>
            </MenuContent>
          </MenuRoot>
          {hasContext && (
            <IconButton label={t('viewmenu.context')} pressed={viewer.showContext} onClick={() => viewer.toggle('showContext')}>
              <Armchair size={16} aria-hidden />
            </IconButton>
          )}
          <button type="button" aria-pressed={viewer.walkthrough} onClick={() => viewer.setWalkthrough(true)} className={button}>
            <Footprints size={15} aria-hidden />
            {t('walk.start')}
          </button>
          <Divider />
        </>
      )}

      <IconButton label={t('bar.zoomOut')} onClick={() => viewer.requestZoom('out')}><ZoomOut size={17} aria-hidden /></IconButton>
      <IconButton label={t('bar.fit')} onClick={() => viewer.requestZoom('fit')}><Maximize size={15} aria-hidden /></IconButton>
      <IconButton label={t('bar.zoomIn')} onClick={() => viewer.requestZoom('in')}><ZoomIn size={17} aria-hidden /></IconButton>

      {three && (
        <>
          <Divider />
          <span className="hidden shrink-0 px-1 text-[12px] text-muted xl:inline">{t('viewbar.sizes')}</span>
          <div role="radiogroup" aria-label={t('viewbar.sizes')} className="flex shrink-0 rounded-full bg-field p-0.5">
            {(['off', 'main', 'all'] as const).map((value) => (
              <button key={value} type="button" role="radio" aria-checked={measures === value} onClick={() => setMeasures(value)}
                className="relative h-8 rounded-full px-3 text-[12px] font-bold text-muted transition-colors aria-checked:text-ink">
                {measures === value && <motion.span aria-hidden layoutId="measure-pill" transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 38 }} className="absolute inset-0 rounded-full bg-paper shadow-soft" />}
                <span className="relative">{t(`viewbar.${value}`)}</span>
              </button>
            ))}
          </div>
          <Divider />
          <IconButton label={t('viewmenu.roof')} pressed={viewer.showRoof} onClick={() => viewer.toggle('showRoof')}>
            <House size={15} aria-hidden />
          </IconButton>
          <IconButton label={t(viewer.animations ? 'motion.off' : 'motion.on')} pressed={viewer.animations} onClick={viewer.toggleAnimations}>
            <Sparkles size={15} aria-hidden />
          </IconButton>
        </>
      )}
    </div>
  )
}
