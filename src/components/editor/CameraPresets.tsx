import { t } from '@/lib/i18n'
import { useViewerStore, type ViewPreset } from '@/store/viewerStore'

/** Floating pill for the 3D viewpoint. Re-selecting the current one re-frames the camera. */
export function CameraPresets() {
  const { view, setView, walkthrough, setWalkthrough } = useViewerStore()
  const views: { value: ViewPreset; label: string }[] = [
    { value: 'iso', label: t('cam.iso') },
    { value: 'top', label: t('arch.top') },
    { value: 'front', label: t('cam.front') },
    { value: 'back', label: t('cam.back') },
    { value: 'left', label: t('cam.left') },
    { value: 'right', label: t('cam.right') },
    { value: 'interior', label: t('cam.interior') },
  ]
  return (
    <div className="glass pointer-events-auto flex max-w-full items-center gap-1 rounded-full p-1.5">
      <div role="group" aria-label={t('cam.label')} className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {views.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={view === item.value}
            onClick={() => setView(item.value)}
            className="min-h-8 shrink-0 rounded-full px-2.5 text-[11px] font-semibold text-muted transition-colors hover:text-ink aria-pressed:bg-white aria-pressed:text-ink aria-pressed:shadow-sm sm:px-3 sm:text-xs"
          >
            {item.label}
          </button>
        ))}
      </div>
      <button type="button" aria-pressed={walkthrough} onClick={() => setWalkthrough(!walkthrough)} className="min-h-8 shrink-0 rounded-full px-2.5 text-[11px] font-semibold text-muted transition-colors hover:text-ink aria-pressed:bg-white aria-pressed:text-ink aria-pressed:shadow-sm sm:px-3 sm:text-xs">{t('walk.start')}</button>
    </div>
  )
}
