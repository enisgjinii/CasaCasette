import { FloorManager } from '@/components/editor/FloorManager'
import { SlidersHorizontal } from 'lucide-react'
import { useEffect, useState } from 'react'
import { CatalogDialog } from '@/components/catalog/CatalogDialog'
import { WalkthroughHud } from '@/components/editor/WalkthroughHud'
import { CameraPresets } from '@/components/editor/CameraPresets'
import { Inspector } from '@/components/editor/Inspector'
import { PlanView } from '@/components/editor/PlanView'
import { SummaryCard } from '@/components/editor/SummaryCard'
import { TopBar } from '@/components/editor/TopBar'
import { ProjectHub } from '@/components/projects/ProjectHub'
import { ZoomControls } from '@/components/editor/ZoomControls'
import { ModelStatusPill } from '@/components/viewer/ModelStatusPill'
import { Viewer3D, preloadScene } from '@/components/viewer/Viewer3D'
import { ConfirmDialog } from '@/components/ui/Dialog'
import { useEstimate } from '@/hooks/useEstimate'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/cn'
import { summaryText } from '@/lib/summary'
import { t } from '@/lib/i18n'
import { decodeShareHash } from '@/lib/share'
import { useProjectStore } from '@/store/projectStore'
import { useViewerStore } from '@/store/viewerStore'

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

  // Keyboard shortcuts: undo/redo, delete the selected opening or extension.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return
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
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selection?.kind === 'furniture') {
        e.preventDefault(); useProjectStore.getState().removeFurniture(selection.id)
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selection?.kind === 'stair') {
        e.preventDefault(); removeStair(selection.id); select(null)
      } else if (e.key === 'Escape') { select(null); useViewerStore.getState().setPlanTool('select') }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo, redo, removeOpening, removeExtension, removePartition, removeStair, select, selection])

  const recoveryRequired = useProjectStore((s) => s.recoveryRequired)
  const panelOpen = viewer.inspectorOpen

  return (
    <div className="viewer-bg flex h-dvh flex-col overflow-hidden">
      <TopBar onMessage={setToast} onNew={() => setConfirmNew(true)} onOpenHub={(tab) => { setHubTab(tab); setHubOpen(true) }} />
      {recoveryRequired && <p role="alert" className="bg-warn-soft px-4 py-2 text-sm text-warn">{t('floors.recovery')}</p>}
      <FloorManager />
      <div className="relative flex min-h-0 flex-1 flex-col lg:flex-row">
        <main className="relative min-h-0 min-w-0 flex-1" aria-label={viewer.mode === 'plan' ? t('plan.label') : t('view.label')}>
          <div className="absolute inset-0">
            {viewer.mode === 'plan' ? (
              <PlanView />
            ) : (
              <Viewer3D
                onReady={() => window.dispatchEvent(new Event('casa-scene-ready'))}
                config={est.config}
                cutaway={viewer.cutaway}
                exploded={viewer.exploded}
                walkthrough={viewer.walkthrough}
                isolatedFloorId={viewer.isolateFloor ? est.config.building?.activeFloorId : undefined}
                selection={selection}
                onSelect={select}
                onMoveOpening={moveOpening}
                view={viewer.view}
                viewNonce={viewer.viewNonce}
                showDimensions={viewer.showDimensions}
                measurementDetail={viewer.measurementDetail}
                showRoof={viewer.showRoof}
              />
            )}
          </div>
          <p className="sr-only">{summaryText(est.config, est.quantities)}</p>
          <ModelStatusPill />

          <div className="pointer-events-none absolute left-3 top-3 z-10 lg:bottom-4 lg:left-4 lg:top-auto">
            <SummaryCard compact={!wide} />
          </div>
          {viewer.mode === '3d' && viewer.walkthrough && <WalkthroughHud />}
          {viewer.mode === '3d' && (
            <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 -translate-x-1/2 max-lg:max-w-[calc(100%-1.5rem)] lg:bottom-auto lg:top-4">
              <CameraPresets />
            </div>
          )}
          {wide && (
            <div className="pointer-events-none absolute bottom-4 right-4 z-10">
              <ZoomControls />
            </div>
          )}
          {wide && !panelOpen && (
            <button
              type="button"
              aria-label={t('insp.open')}
              title={t('insp.open')}
              onClick={() => viewer.toggle('inspectorOpen')}
              className="glass absolute right-4 top-4 z-10 grid size-10 place-items-center rounded-full"
            >
              <SlidersHorizontal size={17} />
            </button>
          )}
          {toast && (
            <div role="status" className="glass anim-fade absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-full px-4 py-2 text-sm font-bold">
              {toast}
            </div>
          )}
        </main>

        {wide ? (
          panelOpen && (
            <aside className="w-[384px] shrink-0 p-3 pl-0">
              <div className="h-full overflow-hidden rounded-[18px] border border-black/[0.06] bg-white shadow-[0_2px_12px_rgb(0_0_0/0.04)]">
                <Inspector onClose={() => viewer.toggle('inspectorOpen')} />
              </div>
            </aside>
          )
        ) : (
          <aside className={cn('relative z-20 shrink-0 rounded-t-[20px] border-t border-black/[0.08] bg-white shadow-[0_-4px_20px_rgb(0_0_0/0.06)]', panelOpen ? 'h-[clamp(240px,46dvh,460px)]' : 'h-[64px]')}>
            <button
              type="button"
              aria-label={panelOpen ? t('insp.close') : t('insp.open')}
              onClick={() => viewer.toggle('inspectorOpen')}
              className="absolute inset-x-0 top-0 z-10 mx-auto h-3 w-24 rounded-full"
            >
              <span className="mx-auto mt-1 block h-1 w-9 rounded-full bg-black/20" />
            </button>
            <Inspector compact />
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
        onConfirm={reset}
        danger
      />
    </div>
  )
}
