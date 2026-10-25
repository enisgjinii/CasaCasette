import { Segmented } from '@/components/ui/Segmented'
import { t } from '@/lib/i18n'
import { useViewerStore, type ViewPreset } from '@/store/viewerStore'

/** Floating pill for the 3D viewpoint. Re-selecting the current one re-frames the camera. */
export function CameraPresets() {
  const { view, setView } = useViewerStore()
  return (
    <div className="glass pointer-events-auto rounded-full p-1.5">
      <Segmented<ViewPreset>
        label={t('cam.label')}
        hideLabel
        size="sm"
        value={view}
        onChange={setView}
        className="[&>div]:bg-transparent"
        options={[
          { value: 'iso', label: t('cam.iso') },
          { value: 'top', label: t('arch.top') },
          { value: 'front', label: t('cam.front') },
          { value: 'back', label: t('cam.back') },
          { value: 'left', label: t('cam.left') },
          { value: 'right', label: t('cam.right') },
        ]}
      />
    </div>
  )
}
