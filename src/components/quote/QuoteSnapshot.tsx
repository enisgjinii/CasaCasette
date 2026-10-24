import { useEffect, useRef, useState } from 'react'
import { Viewer3D, hasWebGL } from '@/components/viewer/Viewer3D'
import type { CabinConfiguration } from '@/domain/cabin/types'
import { captureScene } from '@/lib/capture'
import { t } from '@/lib/i18n'
import { useModelStatus } from '@/store/modelStatusStore'

/**
 * Renders the cabin once in an off-screen 3D scene, captures a PNG and shows that image (so it prints reliably),
 * then tears the scene down. Falls back to nothing when WebGL is unavailable.
 */
export function QuoteSnapshot({ config, onReady }: { config: CabinConfiguration; onReady?: () => void }) {
  const [src, setSrc] = useState<string | null>(null)
  const [failed, setFailed] = useState(!hasWebGL())
  const pending = useModelStatus((s) => s.pending)
  const started = useRef(Date.now())

  useEffect(() => {
    if (src || failed) return
    const id = setInterval(() => {
      const elapsed = Date.now() - started.current
      if (pending > 0 && elapsed < 15000) return
      if (elapsed < 1500) return // let textures settle
      const url = captureScene()
      if (url) {
        setSrc(url)
        onReady?.()
      } else if (elapsed > 20000) {
        setFailed(true)
        onReady?.()
      }
    }, 400)
    return () => clearInterval(id)
  }, [src, failed, pending, onReady])

  if (failed) return null
  return src ? (
    <img src={src} alt={t('quote.snapshotAlt')} className="aspect-video w-full rounded-[14px] bg-[#f4f4f2] object-contain" />
  ) : (
    <>
      <div aria-hidden className="grid aspect-video w-full animate-pulse place-items-center rounded-[14px] bg-[#f1f1ef] text-sm text-muted">
        {t('model.loading')}
      </div>
      <div aria-hidden className="pointer-events-none fixed -left-[2000px] top-0 h-[540px] w-[960px]">
        <Viewer3D config={config} interactive={false} view="iso" showDimensions={false} />
      </div>
    </>
  )
}
