import { useCallback, useEffect, useState } from 'react'
import { Viewer3D, hasWebGL } from '@/components/viewer/Viewer3D'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { captureScene } from '@/lib/capture'
import { t } from '@/lib/i18n'

/** Offscreen scene signals readiness from asset loaders and camera stability, then becomes a printable image. */
export function QuoteSnapshot({ config, onReady }: { config: CabinConfiguration; onReady?: () => void }) {
  const [src, setSrc] = useState<string | null>(null)
  const [failed] = useState(!hasWebGL())
  const capture = useCallback(() => {
    const url = captureScene()
    if (url) setSrc(url)
  }, [])
  useEffect(() => { if (failed) onReady?.() }, [failed, onReady])
  if (failed) return <p className="text-xs text-muted">{t('view.noWebgl')}</p>
  return src ? <img src={src} onLoad={onReady} alt={t('quote.snapshotAlt')} className="aspect-video w-full rounded-[14px] bg-[#f4f4f2] object-contain" /> : <>
    <div aria-hidden className="grid aspect-video w-full animate-pulse place-items-center rounded-[14px] bg-[#f1f1ef] text-sm text-muted">{t('model.loading')}</div>
    <div aria-hidden className="pointer-events-none fixed -left-[2000px] top-0 h-[540px] w-[960px]">
      <Viewer3D config={config} interactive={false} view="iso" showDimensions={false} onReady={capture} />
    </div>
  </>
}
