import { Maximize, ZoomIn, ZoomOut } from 'lucide-react'
import { t } from '@/lib/i18n'
import { useViewerStore } from '@/store/viewerStore'

const btn = 'grid size-10 place-items-center text-ink transition-colors hover:bg-black/5 active:bg-black/10'

export function ZoomControls() {
  const requestZoom = useViewerStore((s) => s.requestZoom)
  return (
    <div className="glass pointer-events-auto flex flex-col overflow-hidden rounded-full">
      <button type="button" aria-label={t('bar.zoomIn')} title={t('bar.zoomIn')} onClick={() => requestZoom('in')} className={btn}><ZoomIn size={18} /></button>
      <button type="button" aria-label={t('bar.fit')} title={t('bar.fit')} onClick={() => requestZoom('fit')} className={`${btn} border-y border-black/8`}><Maximize size={17} /></button>
      <button type="button" aria-label={t('bar.zoomOut')} title={t('bar.zoomOut')} onClick={() => requestZoom('out')} className={btn}><ZoomOut size={18} /></button>
    </div>
  )
}
