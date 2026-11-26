import { AlertTriangle, Loader2 } from 'lucide-react'
import { t } from '@/lib/i18n'
import { useModelStatus } from '@/store/modelStatusStore'

/** Small, unobtrusive status for 3D models: shown while models load, or once if some fell back to a simplified mesh. */
export function ModelStatusPill() {
  const pending = useModelStatus((s) => s.pending)
  const failed = useModelStatus((s) => s.failed.length)
  if (!pending && !failed) return null
  return (
    <div
      role="status"
      title={failed ? t('model.failed') : undefined}
      className="pointer-events-auto absolute bottom-20 left-1/2 z-10 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2 rounded-full border border-line bg-paper/92 px-3.5 py-1.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.08em] text-muted shadow-soft backdrop-blur-md lg:bottom-4"
    >
      {pending ? <Loader2 size={13} className="animate-spin text-secondary" aria-hidden /> : <AlertTriangle size={13} className="text-warn" aria-hidden />}
      <span>{pending ? t('model.loading') : t('model.failed')}</span>
    </div>
  )
}
