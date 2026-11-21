import { useViewerStore } from '@/store/viewerStore'
import { t, type TranslationKey } from '@/lib/i18n'

export const floorLabel = (name: string, index: number) => name || t(`floors.level${index}` as TranslationKey)

export function FloorManager() {
  const viewer = useViewerStore()
  return <nav aria-label={t('floors.title')} className="z-20 flex shrink-0 items-center gap-2 overflow-x-auto border-b border-black/5 bg-white/75 px-3 py-2">
    <span className="px-2 text-xs font-semibold text-muted">{t('floors.level0')}</span>
    <button className="shrink-0 rounded-lg px-3 py-2 text-xs font-semibold" aria-pressed={viewer.cutaway} onClick={() => viewer.setCutaway(!viewer.cutaway)}>{t('arch.cutaway')}</button>
    <button className="shrink-0 rounded-lg px-3 py-2 text-xs font-semibold" aria-pressed={viewer.exploded} onClick={() => viewer.setExploded(!viewer.exploded)}>{t('arch.exploded')}</button>
  </nav>
}
