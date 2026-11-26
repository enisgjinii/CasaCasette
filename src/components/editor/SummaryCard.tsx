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

function Fact({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={cn('min-w-0', wide && 'col-span-2')}>
      <dt className="font-mono text-[8px] font-bold uppercase tracking-[0.12em] text-faint">{label}</dt>
      <dd className="tnum mt-0.5 truncate text-[11.5px] font-bold text-ink">{value}</dd>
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
      className={cn(
        'studio-glass pointer-events-auto overflow-hidden rounded-[20px]',
        compact ? 'w-[min(280px,calc(100vw-1.5rem))]' : 'w-[272px]',
      )}
    >
      <button
        type="button"
        aria-expanded={priceOpen}
        aria-label={priceOpen ? t('det.collapse') : t('det.expand')}
        onClick={() => toggle('priceOpen')}
        className={cn('flex w-full items-center gap-3 px-4 text-left', compact && !priceOpen ? 'py-2.5' : 'pb-3 pt-3')}
      >
        <span className="min-w-0 flex-1">
          <span className="eyebrow flex items-center gap-1.5">
            <span aria-hidden className="size-1.5 rounded-full bg-primary" />
            {t('det.price')}
          </span>
          <AnimatedNumber
            value={breakdown.totalCents}
            format={formatEUR}
            className={cn('tnum mt-1 block font-display font-bold leading-none tracking-[-0.045em] text-ink', compact && !priceOpen ? 'text-[23px]' : 'text-[30px]')}
          />
          <span className="mt-1.5 block font-mono text-[8.5px] uppercase tracking-[0.12em] text-faint">
            {breakdown.vatEnabled ? t('sum.priceIncl') : t('sum.priceExcl')} · {t('app.demoBadge')}
          </span>
        </span>
        <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full border border-line bg-paper text-muted">
          {priceOpen ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
        </span>
      </button>

      {priceOpen && (
        <div className="anim-fade thin-scroll max-h-[min(48dvh,420px)] overflow-y-auto border-t border-line px-4 pb-4 pt-3">
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5 rounded-[10px] bg-wash/70 p-3">
            <Fact label={t('sum.size')} value={`${formatM(d.widthM, 1)} × ${formatM(d.depthM, 1)} × ${formatM(d.wallHeightM, 2)}`} wide />
            <Fact label={t('sum.floorArea')} value={formatM2(quantities.floorAreaM2)} />
            <Fact label={t('sum.walls')} value={`${config.wallThicknessMm} mm`} />
            <Fact label={t('sum.roof')} value={`${t(`roof.${config.roof.type}`)} · ${Math.round(config.roof.pitchDeg * 10) / 10}°`} wide />
            <Fact label={t('sum.components')} value={t('sum.componentsValue', { doors: quantities.doorCount, windows: quantities.windowCount })} wide />
          </dl>
          <div className="my-3 h-px bg-line" />
          <PriceBreakdown breakdown={breakdown} internal={showCosts} />

          {validation.issues.filter((i) => (i.code.startsWith('building-') || i.code.startsWith('footprint-'))).map((i, index) => (
            <p key={index} role={i.severity === 'error' ? 'alert' : 'status'} className={`mt-2 text-xs ${i.severity === 'error' ? 'text-danger' : 'text-warn'}`}>
              {t(`val.${i.code}` as TranslationKey)}
            </p>
          ))}
          {config.building && config.building.floors.length > 1 && <p className="mt-2 text-xs text-muted">{t('arch.priceScope')}</p>}
          {bad > 0 && <p role="alert" className="mt-2 text-xs font-bold text-danger">{t('sum.invalid')}</p>}
          {technicalReviewNeeded(config) && <p role="status" className="mt-2 text-xs text-warn">{t('wall.review')}</p>}

          <Button variant="primary" className="mt-3 w-full" onClick={() => navigate('/preventivo')} icon={<FileCheck2 size={15} aria-hidden />}>
            {t('det.cta')}
          </Button>
          <Disclaimer className="mt-2.5" />
        </div>
      )}

      {!priceOpen && (
        <div className={cn('px-4 pb-3.5', compact && 'hidden')}>
          <Button variant="primary" className="w-full" onClick={() => navigate('/preventivo')} icon={<FileCheck2 size={15} aria-hidden />}>
            {t('det.cta')}
          </Button>
          <p className="mt-2 text-center text-[10px] leading-snug text-faint">{t('price.disclaimer')}</p>
        </div>
      )}
    </section>
  )
}
