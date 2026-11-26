import { cn } from '@/lib/cn'
import { formatEUR, formatNumber } from '@/lib/format'
import { t } from '@/lib/i18n'
import type { PricingBreakdown } from '@/domain/pricing/types'
import { AnimatedNumber } from '@/components/ui/AnimatedNumber'

interface Props {
  breakdown: PricingBreakdown
  /** Internal demo view: show costs, margin and the markup method. */
  internal: boolean
  className?: string
}

function Row({ label, value, strong, muted, hint }: { label: string; value: string; strong?: boolean; muted?: boolean; hint?: string }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-3 py-[5px] text-[12.5px]', strong && 'font-semibold', muted && 'text-muted')}>
      <dt className="min-w-0">
        {label}
        {hint && <span className="ml-1.5 text-[11px] font-normal text-muted">{hint}</span>}
      </dt>
      <dd className="tnum shrink-0 font-mono text-[11.5px]">{value}</dd>
    </div>
  )
}

/** Category breakdown. Customer view shows selling prices; internal view shows costs, markup and margin. */
export function PriceBreakdown({ breakdown: b, internal, className }: Props) {
  return (
    <div className={className}>
      <dl>
        {b.categories.map((c) => (
          <Row key={c.category} label={t(`price.cat.${c.category}`)} value={formatEUR(internal ? c.costCents : c.priceCents)} />
        ))}
      </dl>
      <dl className="mt-1.5 border-t border-line pt-1.5">
        {internal && (
          <>
            <Row label={t('price.totalCost')} value={formatEUR(b.totalCostCents)} strong />
            <Row
              label={t('price.margin')}
              hint={t(`price.method.${b.markupMethod}`)}
              value={`+ ${formatEUR(b.totalMarkupCents)}`}
            />
          </>
        )}
        <Row label={t('price.subtotal')} value={formatEUR(b.subtotalCents)} strong={internal} />
        {b.vatEnabled && <Row label={t('price.vat', { pct: formatNumber(b.vatPercent, b.vatPercent % 1 ? 1 : 0) })} value={formatEUR(b.vatCents)} muted />}
        {internal && <Row label={t('price.effectiveMargin')} value={`${formatNumber(b.effectiveMarginPercent, 1)}%`} muted />}
      </dl>
      <div className="mt-2 flex items-baseline justify-between gap-3 border-t border-ink/80 pt-3">
        <span className="text-[13px] font-bold">{t('price.total')}</span>
        <AnimatedNumber value={b.totalCents} format={formatEUR} className="tnum font-display text-[26px] font-bold leading-none tracking-[-0.04em]" />
      </div>
      <p className="mt-1 text-right font-mono text-[9px] uppercase tracking-[0.1em] text-faint">{b.vatEnabled ? t('sum.priceIncl') : t('sum.priceExcl')}</p>
    </div>
  )
}
