import { ChevronDown, ChevronUp, FileCheck2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Disclaimer } from '@/components/pricing/Disclaimer'
import { PriceBreakdown } from '@/components/pricing/PriceBreakdown'
import { AnimatedNumber } from '@/components/ui/AnimatedNumber'
import { Button } from '@/components/ui/Button'
import { invalidOpeningCount, technicalReviewNeeded } from '@/domain/validation/validate'
import { useEstimate } from '@/hooks/useEstimate'
import { cn } from '@/lib/cn'
import { formatEUR, formatM, formatM2 } from '@/lib/format'
import { t, type TranslationKey } from '@/lib/i18n'
import { useViewerStore } from '@/store/viewerStore'

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-[3px] text-[13px]">
      <dt className="text-muted">{label}</dt>
      <dd className="tnum text-right font-bold">{value}</dd>
    </div>
  )
}

/** Floating price card: live total, expandable breakdown, quotation button. */
export function SummaryCard({ compact }: { compact?: boolean }) {
  const { config, quantities, breakdown, validation } = useEstimate()
  const { priceOpen, toggle, showCosts } = useViewerStore()
  const navigate = useNavigate()
  const d = config.dimensions
  const bad = invalidOpeningCount(validation)

  return (
    <section
      aria-label={t('det.title')}
      className={cn('glass pointer-events-auto rounded-[20px]', compact ? 'w-[min(280px,calc(100vw-1.5rem))]' : 'w-[300px]')}
    >
      <button
        type="button"
        aria-expanded={priceOpen}
        aria-label={priceOpen ? t('det.collapse') : t('det.expand')}
        onClick={() => toggle('priceOpen')}
        className={cn('flex w-full items-center gap-3 px-4 text-left', compact && !priceOpen ? 'py-2.5' : 'pb-2.5 pt-3.5')}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-bold uppercase tracking-[0.08em] text-faint">{t('det.price')}</span>
          <AnimatedNumber value={breakdown.totalCents} format={formatEUR} className="tnum block font-display text-[26px] font-bold leading-tight tracking-tight text-ink" />
        </span>
        {priceOpen ? <ChevronDown size={18} className="shrink-0 text-faint" aria-hidden /> : <ChevronUp size={18} className="shrink-0 text-faint" aria-hidden />}
      </button>
      {priceOpen && (
        <div className="anim-fade thin-scroll max-h-[min(46dvh,380px)] overflow-y-auto border-t border-black/8 px-4 pb-3 pt-3">
          <dl>
            <Fact label={t('sum.size')} value={`${formatM(d.widthM, 1)} × ${formatM(d.depthM, 1)} × ${formatM(d.wallHeightM, 2)}`} />
            <Fact label={t('sum.floorArea')} value={formatM2(quantities.floorAreaM2)} />
            <Fact label={t('sum.walls')} value={`${config.wallThicknessMm} mm`} />
            <Fact label={t('sum.roof')} value={`${t(`roof.${config.roof.type}`)} · ${config.roof.pitchDeg}°`} />
            <Fact label={t('sum.components')} value={t('sum.componentsValue', { doors: quantities.doorCount, windows: quantities.windowCount })} />
          </dl>
          <div className="my-3 h-px bg-black/8" />
          <PriceBreakdown breakdown={breakdown} internal={showCosts} />
        </div>
      )}
      <div className={cn('px-4 pb-4 pt-1', compact && !priceOpen && 'hidden')}>
        {validation.issues.filter((i) => (i.code.startsWith('building-') || i.code.startsWith('footprint-'))).map((i, index) => <p key={index} role={i.severity === 'error' ? 'alert' : 'status'} className={`mb-2 text-xs ${i.severity === 'error' ? 'text-danger' : 'text-warn'}`}>{t(`val.${i.code}` as TranslationKey)}</p>)}
        {config.building && config.building.floors.length > 1 && priceOpen && <p className="mb-2 text-xs text-muted">{t('arch.priceScope')}</p>}
        {bad > 0 && <p role="alert" className="mb-2 text-xs font-bold text-danger">{t('sum.invalid')}</p>}
        {technicalReviewNeeded(config) && <p role="status" className="mb-2 text-xs text-warn">{t('wall.review')}</p>}
        <Button variant="primary" className="w-full" onClick={() => navigate('/preventivo')} icon={<FileCheck2 size={16} aria-hidden />}>
          {t('det.cta')}
        </Button>
        {priceOpen && <Disclaimer className="mt-3" />}
        {!priceOpen && <p className="mt-2 text-center text-[11px] leading-snug text-faint">{t('price.disclaimer')}</p>}
      </div>
    </section>
  )
}
