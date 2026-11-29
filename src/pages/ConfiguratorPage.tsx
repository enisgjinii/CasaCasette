import { ChevronUp, SlidersHorizontal } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { ViewBar } from '@/components/editor/ViewBar'
import { MeasurementHint } from '@/components/editor/InspectionMenu'
import { PresentationBar } from '@/components/editor/PresentationBar'
import { SelectionCard, ViewerHint } from '@/components/editor/ViewerHud'
import { BuildSteps } from '@/components/editor/BuildSteps'
import { CatalogDialog } from '@/components/catalog/CatalogDialog'
import { WalkthroughHud } from '@/components/editor/WalkthroughHud'
import { Inspector } from '@/components/editor/Inspector'
import { DrawingSheets } from '@/components/editor/DrawingSheets'
import { SummaryCard } from '@/components/editor/SummaryCard'
import { TopBar } from '@/components/editor/TopBar'
import { ProjectHub } from '@/components/projects/ProjectHub'
import { ModelStatusPill } from '@/components/viewer/ModelStatusPill'
import { Viewer3D, preloadScene } from '@/components/viewer/Viewer3D'
import { ConfirmDialog } from '@/components/ui/Dialog'
import { SITE_CATALOG, instantiateOfficialProduct } from '@/data/templates'
import { useEstimate } from '@/hooks/useEstimate'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useMotion } from '@/hooks/useMotion'
import { cn } from '@/lib/cn'
import { summaryText } from '@/lib/summary'
import { t } from '@/lib/i18n'
import { decodeShareHash } from '@/lib/share'
import { useProjectStore } from '@/store/projectStore'
import { useViewerStore } from '@/store/viewerStore'
import './configurator.css'

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  return Boolean(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable))
}

export default function ConfiguratorPage() {
  const est = useEstimate()
  const selection = useProjectStore((s) => s.selection)
  const { select, load, moveOpening, reset, undo, redo, removeOpening, removeExtension, removePartition, removeStair } = useProjectStore()
  const viewer = useViewerStore()
  const wide = useMediaQuery('(min-width: 1024px)')
  const toast = viewer.toast
  const setToast = viewer.setToast
  const [confirmNew, setConfirmNew] = useState(false)
  const motion = useMotion()
  const [buildConfig, setBuildConfig] = useState<CabinConfiguration | null>(null)
  const [timeline, setTimeline] = useState<gsap.core.Timeline | null>(null)
  const root = useRef<HTMLDivElement>(null)

  // One-time entrance. Props are cleared afterwards so layout and positioning stay CSS-owned.
  useLayoutEffect(() => {
    // Read once: switching animations on later must not replay the page entrance.
    if (!useViewerStore.getState().animations || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const context = gsap.context(() => {
      const clearProps = 'transform,opacity,visibility'
      gsap.timeline({ defaults: { duration: 0.7, ease: 'power3.out', clearProps } })
        .from('.studio > header, .studio > .studio-actions', { y: -28, autoAlpha: 0 })
        .from('.studio-aside', { x: 48, autoAlpha: 0 }, 0.18)
        .from('.studio-float', { y: 22, scale: 0.94, autoAlpha: 0, stagger: 0.1, ease: 'back.out(1.5)' }, 0.32)
    }, root)
    return () => context.revert()
  }, [])
  const [hubOpen, setHubOpen] = useState(false)
  const [hubTab, setHubTab] = useState<'projects' | 'templates'>('projects')

  useEffect(() => {
    const hub = new URLSearchParams(location.search).get('hub')
    if (hub === 'templates' || hub === 'projects') {
      setHubTab(hub)
      setHubOpen(true)
      history.replaceState(null, '', location.pathname)
    }
  }, [])

  useEffect(preloadScene, [])

  // A product picked on the landing page; undo brings the previous project back.
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('product')
    if (!id || !SITE_CATALOG.some((p) => p.id === id)) return
    history.replaceState(null, '', location.pathname)
    load(instantiateOfficialProduct(id))
    useViewerStore.getState().setView('catalogue')
  }, [load])

  // Shared link (#p=…): validate, then load.
  useEffect(() => {
    const shared = decodeShareHash(location.hash)
    if (!shared) return
    history.replaceState(null, '', location.pathname)
    if (shared.ok) {
      load(shared.value)
      setToast(t('toolbar.imported'))
    } else setToast(t('toolbar.importFailed'))
  }, [load, setToast])

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 2600)
    return () => clearTimeout(id)
  }, [toast, setToast])

  const projectId = est.config.id
  const lastProject = useRef(projectId)
  useEffect(() => {
    if (lastProject.current === projectId) return
    lastProject.current = projectId
    useViewerStore.getState().resetInspection()
  }, [projectId])

  // Measured points are fixed in space, so they no longer describe a design whose geometry changed.
  const { dimensions, roof, openings, footprint, extension } = est.config
  const geometry = JSON.stringify([projectId, dimensions, roof, openings, footprint, extension])
  const lastGeometry = useRef(geometry)
  useEffect(() => {
    if (lastGeometry.current === geometry) return
    lastGeometry.current = geometry
    useViewerStore.getState().clearMeasurements()
  }, [geometry])

  // Keyboard shortcuts: undo/redo, delete the selected opening or extension.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.defaultPrevented) return
      if (useViewerStore.getState().presenting) {
        if (e.key === 'Escape') useViewerStore.getState().setPresenting(false)
        return
      }
      const inspection = useViewerStore.getState()
      if (inspection.mode === '3d' && inspection.view !== 'interior' && !inspection.walkthrough && (inspection.measuring || inspection.explosion > 0 || inspection.section.axis !== 'off') &&
          (e.key === 'Delete' || e.key === 'Backspace')) return
      const mod = e.metaKey || e.ctrlKey
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) redo()
        else undo()
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        redo()
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selection?.kind === 'opening') {
        e.preventDefault()
        removeOpening(selection.id)
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selection?.kind === 'extension') {
        e.preventDefault()
        removeExtension()
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selection?.kind === 'partition') {
        e.preventDefault(); removePartition(selection.id); select(null)
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selection?.kind === 'wallOpening') {
        e.preventDefault(); useProjectStore.getState().removeWallOpening(selection.id)
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selection?.kind === 'drawnWall') {
        e.preventDefault(); useProjectStore.getState().removeWall(selection.id)
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selection?.kind === 'context') {
        e.preventDefault(); useProjectStore.getState().removeContext(selection.id)
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selection?.kind === 'furniture') {
        e.preventDefault(); useProjectStore.getState().removeFurniture(selection.id)
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selection?.kind === 'stair') {
        e.preventDefault(); removeStair(selection.id); select(null)
      } else if (e.key === 'Escape') {
        if (buildConfig) { setBuildConfig(null); return }
        const state = useViewerStore.getState()
        // These tools only exist in the exterior 3D view; elsewhere Escape acts on what is visible.
        if (state.mode === '3d' && state.view !== 'interior' && !state.walkthrough) {
          if (state.measuring) { state.setMeasuring(false); return }
          if (state.section.axis !== 'off') { state.setSection({ axis: 'off' }); return }
          if (state.explosion > 0) { state.setExplosion(0); return }
        }
        select(null)
        useViewerStore.getState().setPlanTool('select')
        useViewerStore.getState().setViewportTool('select')
      } else if (!mod && !e.altKey) {
        const state = useViewerStore.getState()
        if (state.mode !== '3d' || state.walkthrough || state.view === 'interior') return
        const key = e.key.toLowerCase()
        if (key === 'v') state.setViewportTool('select')
        if (key === 'm') state.setViewportTool('move')
        if (key === 'r') state.setViewportTool('rotate')
        if (key === 'h') state.setViewportTool('pan')
        if (key === 'f') state.requestZoom(selection ? 'focus' : 'fit')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo, redo, removeOpening, removeExtension, removePartition, removeStair, select, selection, buildConfig])

  const recoveryRequired = useProjectStore((s) => s.recoveryRequired)
  const walking = viewer.mode === '3d' && viewer.walkthrough
  const presenting = viewer.mode === '3d' && viewer.presenting
  const ownsFullscreen = useRef(false)
  // Walk mode is full screen: settings, price and camera controls step out of the way.
  const panelOpen = viewer.inspectorOpen && !walking && !presenting
  /** Width in px covered by the floating settings panel, including its margins. */
  const panelInset = wide && panelOpen ? 336 : 0
  /** The cabin and plan are centred in what the panel and the dock leave free. */
  const viewInset = walking ? 0 : panelInset
  const standing = viewer.mode === '3d' && !viewer.walkthrough && viewer.view === 'interior'
  // Going inside ends the build-up, so it neither moves the camera nor replays on the way out.
  const inside = walking || standing
  useEffect(() => {
    if (buildConfig && (!motion || presenting || inside || viewer.mode !== '3d' || viewer.measuring || viewer.section.axis !== 'off' || viewer.explosion > 0 || buildConfig !== est.config)) {
      setBuildConfig(null)
    }
  }, [motion, presenting, inside, viewer.mode, viewer.measuring, viewer.section.axis, viewer.explosion, buildConfig, est.config])
  useEffect(() => {
    if (presenting || !ownsFullscreen.current) return
    ownsFullscreen.current = false
    if (document.fullscreenElement === document.documentElement) void document.exitFullscreen().catch(() => undefined)
  }, [presenting])
  /** The cabin is still assembling, so size lines wait until it stands. */
  const building = motion && !inside && !presenting && !viewer.measuring && viewer.section.axis === 'off' && viewer.explosion === 0 && buildConfig === est.config
  const replayBuild = () => {
    viewer.setSection({ axis: 'off' })
    viewer.setMeasuring(false)
    viewer.setExplosion(0)
    setBuildConfig(est.config)
    timeline?.restart()
  }

  return (
    <div ref={root} className={cn('studio relative flex h-dvh flex-col overflow-hidden', motion && 'studio-motion')}>
      {!presenting && <TopBar
        onMessage={setToast}
        onNew={() => setConfirmNew(true)}
        onOpenHub={(tab) => { setHubTab(tab); setHubOpen(true) }}
        hidden={walking}
        panelOpen={panelOpen}
        onTogglePanel={wide ? () => viewer.toggle('inspectorOpen') : undefined}
      />}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <main className="relative min-h-0 min-w-0 flex-1" aria-label={viewer.mode === 'plan' ? t('plan.label') : t('view.label')}>
          {viewer.mode === 'plan' ? (
            <div className="absolute bottom-0 left-0 top-[3.9rem]" style={{ right: viewInset }}>
              <DrawingSheets />
            </div>
          ) : (
            <div className="absolute inset-0">
              <Viewer3D
                onReady={() => window.dispatchEvent(new Event('casa-scene-ready'))}
                config={est.config}
                cutaway={viewer.cutaway}
                explosion={presenting ? 0 : viewer.explosion}
                walkthrough={viewer.walkthrough}
                isolatedFloorId={viewer.isolateFloor ? est.config.building?.activeFloorId : undefined}
                selection={selection}
                onSelect={select}
                onMoveOpening={(id, offset, sill) => moveOpening(id, offset, sill, undefined, true)}
                view={viewer.view}
                viewNonce={viewer.viewNonce}
                showDimensions={viewer.showDimensions && !building && !presenting}
                detailedDimensions={viewer.detailedDimensions}
                showRoof={viewer.showRoof}
                insetRight={viewInset}
                assembly={building ? { onTimeline: setTimeline } : undefined}
              />
            </div>
          )}
          <p className="sr-only">{summaryText(est.config, est.quantities)}</p>

          {/* Floating controls live in the area left uncovered by the header and the settings panel. */}
          <div className="pointer-events-none absolute bottom-0 left-0 top-[3.9rem] z-10" style={{ right: panelInset }}>
            {recoveryRequired && <p role="alert" className="pointer-events-auto absolute inset-x-3 top-14 rounded-xl bg-warn-soft px-4 py-2 text-sm text-warn">{t('floors.recovery')}</p>}
            <ModelStatusPill />
            {walking && <WalkthroughHud />}
            {presenting && <div className="absolute bottom-4 left-0 right-0 flex justify-center">
              <PresentationBar projectId={est.config.id} name={est.config.name} fullscreen={() => {
                if (document.fullscreenElement) {
                  void document.exitFullscreen().then(() => { ownsFullscreen.current = false }, () => undefined)
                } else {
                  void document.documentElement.requestFullscreen().then(() => { ownsFullscreen.current = true }, () => undefined)
                }
              }} />
            </div>}
            {!walking && !presenting && (
              <>
                <div className={cn('absolute left-3 lg:bottom-3', viewer.priceOpen ? 'max-lg:top-[5.65rem]'
                  : 'max-lg:left-auto max-lg:right-2 max-lg:-top-[3.4rem] sm:max-lg:right-3')}>
                  <div className="studio-float">
                    <SummaryCard compact={!wide} />
                  </div>
                </div>
                <div className="absolute bottom-3 left-3 right-3 flex flex-col items-center gap-2 lg:left-[18rem]">
                  {standing && (
                    <div className="studio-glass pointer-events-auto flex items-center gap-3 rounded-full py-1 pl-4 pr-1 text-[12px]">
                      <span className="text-ink">{t('interior.hint')}</span>
                      <button type="button" className="h-8 shrink-0 rounded-full bg-forest px-4 font-bold text-paper" onClick={() => viewer.setView('iso')}>{t('interior.exit')}</button>
                    </div>
                  )}
                  {viewer.mode === '3d' && !standing && (viewer.measuring ? <MeasurementHint /> : viewer.section.axis !== 'off' ? null : building ? (
                    <BuildSteps timeline={timeline} onSkip={() => setBuildConfig(null)} />
                  ) : selection ? (
                    <SelectionCard />
                  ) : (
                    wide && <ViewerHint />
                  ))}
                  <ViewBar onReplay={motion ? replayBuild : undefined} />
                </div>
              </>
            )}
            {toast && (
              <div role="status" className="anim-fade absolute left-1/2 top-1 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full bg-forest px-4 py-2 text-xs font-bold text-paper shadow-float">
                <span aria-hidden className="size-1.5 rounded-full bg-primary" />
                {toast}
              </div>
            )}
          </div>
        </main>

        {walking || presenting ? null : wide ? (
          panelOpen && (
            <aside className="studio-aside absolute bottom-3 right-3 top-[7.4rem] z-20 w-[312px]">
              <div className="studio-panel studio-glass h-full overflow-hidden rounded-2xl">
                <Inspector onClose={() => viewer.toggle('inspectorOpen')} />
              </div>
            </aside>
          )
        ) : (
          <aside className={cn('studio-aside studio-panel studio-glass relative z-20 mx-2 mb-2 shrink-0 overflow-hidden rounded-2xl', panelOpen ? 'h-[clamp(300px,50dvh,520px)]' : 'h-[60px]')}>
            {panelOpen ? (
              <>
                <button
                  type="button"
                  aria-label={t('insp.close')}
                  onClick={() => viewer.toggle('inspectorOpen')}
                  className="absolute inset-x-0 top-0 z-10 mx-auto h-4 w-24 rounded-full"
                >
                  <span className="mx-auto mt-1.5 block h-1 w-9 rounded-full bg-ink/20" />
                </button>
                <div className="h-full pt-2">
                  <Inspector compact onClose={() => viewer.toggle('inspectorOpen')} />
                </div>
              </>
            ) : (
              <button
                type="button"
                onClick={() => viewer.toggle('inspectorOpen')}
                className="flex h-full w-full items-center gap-3 px-4 text-left"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-[8px] bg-forest text-paper">
                  <SlidersHorizontal size={15} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-mono text-[8.5px] font-bold uppercase tracking-[0.14em] text-faint">{t('insp.label')}</span>
                  <span className="block truncate text-[13px] font-bold tracking-[-0.01em]">{t('insp.title')}</span>
                </span>
                <ChevronUp size={18} className="shrink-0 text-muted" aria-hidden />
              </button>
            )}
          </aside>
        )}
      </div>
      <CatalogDialog />
      <ProjectHub open={hubOpen} onOpenChange={setHubOpen} initialTab={hubTab} onMessage={setToast} />
      <ConfirmDialog
        open={confirmNew}
        onOpenChange={setConfirmNew}
        title={t('toolbar.resetTitle')}
        description={t('toolbar.resetBody')}
        confirmLabel={t('toolbar.resetConfirm')}
        onConfirm={() => {
          reset()
          // Also drop temporary view states so the restored project is shown as it first appears.
          viewer.setCutaway(false)
          viewer.setExplosion(0)
          viewer.setPlanTool('select')
          if (viewer.mode === '3d') viewer.setView('iso')
        }}
        danger
      />
    </div>
  )
}
