import { ArrowLeft, Check, RotateCcw, ShieldAlert } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Wordmark, DemoBadge } from '@/components/layout/Wordmark'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/Dialog'
import { NumberField } from '@/components/ui/NumberField'
import { Segmented } from '@/components/ui/Segmented'
import { Toggle } from '@/components/ui/Toggle'
import { AnimatedNumber } from '@/components/ui/AnimatedNumber'
import { RATE_GROUPS } from '@/data/openingCatalog'
import { FLOOR_THICKNESSES_MM, GLAZINGS, ROOF_COVERINGS, ROOF_TYPES, WALL_THICKNESSES_MM } from '@/domain/cabin/types'
import { COST_CATEGORIES, type MarkupMethod, type PricingConfig } from '@/domain/pricing/types'
import { useEstimate } from '@/hooks/useEstimate'
import { cn } from '@/lib/cn'
import { formatEUR } from '@/lib/format'
import { t } from '@/lib/i18n'
import { usePricingStore } from '@/store/pricingStore'

type Update = (mutator: (draft: PricingConfig) => void) => void

function Card({ title, help, index, wide, children }: { title: string; help?: string; index: string; wide?: boolean; children: ReactNode }) {
  return (
    <section className={cn('rounded-[14px] border border-line bg-paper p-5 shadow-soft', wide && 'xl:col-span-2')}>
      <div className="flex items-baseline gap-2.5">
        <span className="font-mono text-[10px] font-bold tracking-[0.1em] text-faint">{index}</span>
        <h2 className="font-display text-[16px] font-bold tracking-[-0.025em]">{title}</h2>
      </div>
      {help && <p className="mt-1.5 max-w-prose text-[12px] leading-relaxed text-muted">{help}</p>}
      <div className={cn('mt-4 grid grid-cols-2 gap-x-3 gap-y-3.5', wide ? 'sm:grid-cols-3 xl:grid-cols-4' : 'sm:grid-cols-2 xl:grid-cols-3')}>{children}</div>
    </section>
  )
}

function Rate({ label, unit, value, onCommit, max = 100000, decimals = 2, step = 0.5, min = 0 }: {
  label: string; unit: string; value: number; onCommit(v: number): void; max?: number; decimals?: number; step?: number; min?: number
}) {
  return <NumberField label={label} unit={unit} value={value} min={min} max={max} step={step} decimals={decimals} onCommit={onCommit} />
}

export default function AdminPricingPage() {
  const { pricing, config, breakdown } = useEstimate()
  const apply = usePricingStore((s) => s.update)
  const reset = usePricingStore((s) => s.reset)
  const [error, setError] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [justReset, setJustReset] = useState(false)

  const update: Update = (mutator) => {
    const res = apply(mutator)
    setJustReset(false)
    setError(res.ok ? null : t('admin.invalid', { message: res.error }))
  }

  const margin = pricing.markup.method === 'margin-on-price'
  const maxMarkup = margin ? 99 : 300

  return (
    <div className="min-h-dvh bg-canvas pb-20">
      <header className="sticky top-0 z-20 border-b border-line bg-paper/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <Link to="/configurator" aria-label={t('admin.open')} className="shrink-0 rounded-lg"><Wordmark /></Link>
          <DemoBadge />
          <div className="flex-1" />
          <Link to="/configurator" className="inline-flex h-9 items-center gap-2 rounded-[8px] px-3 text-[13px] font-bold text-muted transition-colors hover:bg-black/5 hover:text-ink">
            <ArrowLeft size={14} aria-hidden />
            {t('admin.open')}
          </Link>
        </div>
        <div role="note" className="flex items-center justify-center gap-2 border-t border-warn/15 bg-warn-soft px-4 py-1.5 text-center font-mono text-[9.5px] font-bold uppercase tracking-[0.1em] text-warn">
          <ShieldAlert size={13} aria-hidden />
          {t('admin.banner')}
        </div>
      </header>

      <main className="mx-auto mt-8 grid max-w-6xl grid-cols-1 gap-4 px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">{t('admin.kicker')}</p>
            <h1 className="mt-1.5 font-display text-[32px] font-bold tracking-[-0.045em] sm:text-[38px]">{t('admin.title')}</h1>
            <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-muted">{t('admin.lead')}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.1em] text-secondary">
              <Check size={13} aria-hidden /> {justReset ? t('admin.resetDone') : t('admin.saved')}
            </span>
            <Button size="sm" icon={<RotateCcw size={14} />} onClick={() => setConfirm(true)}>{t('admin.reset')}</Button>
          </div>
        </div>

        <div className="sticky top-[104px] z-10 overflow-hidden rounded-[14px] border border-forest bg-forest text-paper shadow-float">
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
            <div className="min-w-0">
              <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-primary">{t('admin.preview')}</p>
              <p className="mt-1 truncate text-[13px] font-semibold text-paper/90">{config.name} · {config.dimensions.widthM.toFixed(1)} × {config.dimensions.depthM.toFixed(1)} m · {config.wallThicknessMm} mm</p>
            </div>
            <div className="text-right">
              <AnimatedNumber value={breakdown.totalCents} format={formatEUR} className="tnum font-display text-[26px] font-bold tracking-[-0.03em] text-paper" />
              <p className="text-[10.5px] text-paper/60">{breakdown.vatEnabled ? t('sum.priceIncl') : t('sum.priceExcl')}</p>
            </div>
          </div>
        </div>

        {error && <p role="alert" className="rounded-[10px] bg-danger-soft px-4 py-3 text-sm text-danger ring-1 ring-danger/20">{error}</p>}

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Card title={t('admin.walls.title')} help={t('admin.walls.help')} index="01">
            {WALL_THICKNESSES_MM.map((mm) => (
              <Rate key={mm} label={`${mm} mm`} unit={t('admin.unit.eurM2')} value={pricing.wallRatePerM2[mm]} onCommit={(v) => update((d) => { d.wallRatePerM2[mm] = v })} />
            ))}
          </Card>

          <Card title={t('admin.floor.title')} help={t('admin.floor.help')} index="02">
            {FLOOR_THICKNESSES_MM.map((mm) => (
              <Rate key={mm} label={`${mm} mm`} unit={t('admin.unit.eurM2')} value={pricing.floorRatePerM2[mm]} onCommit={(v) => update((d) => { d.floorRatePerM2[mm] = v })} />
            ))}
          </Card>

          <Card title={t('admin.roof.title')} help={t('admin.roof.help')} index="03" wide>
            {ROOF_TYPES.map((r) => (
              <Rate key={r} label={`${t('admin.roof.structure')}: ${t(`roof.${r}`)}`} unit={t('admin.unit.eurM2')} value={pricing.roofStructureRatePerM2[r]} onCommit={(v) => update((d) => { d.roofStructureRatePerM2[r] = v })} />
            ))}
            {ROOF_COVERINGS.map((c) => (
              <Rate key={c} label={`${t('admin.roof.covering')}: ${t(`roof.${c}`)}`} unit={t('admin.unit.eurM2')} value={pricing.roofCoveringRatePerM2[c]} onCommit={(v) => update((d) => { d.roofCoveringRatePerM2[c] = v })} />
            ))}
          </Card>

          <Card title={t('admin.openings.title')} help={t('admin.openings.help')} index="04" wide>
            {RATE_GROUPS.map((v) => (
              <div key={v} className="col-span-2 grid grid-cols-2 gap-3">
                <Rate label={`${t(`grp.${v}`)} · ${t('admin.openings.fixed')}`} unit={t('admin.unit.eurPz')} value={pricing.openings[v].fixed} onCommit={(x) => update((d) => { d.openings[v].fixed = x })} />
                <Rate label={`${t(`grp.${v}`)} · ${t('admin.openings.perM2')}`} unit={t('admin.unit.eurM2')} value={pricing.openings[v].perM2} onCommit={(x) => update((d) => { d.openings[v].perM2 = x })} />
              </div>
            ))}
          </Card>

          <Card title={t('admin.glazing.title')} help={t('admin.glazing.help')} index="05">
            {GLAZINGS.map((g) => (
              <Rate key={g} label={t(`fin.glazing.${g}`)} unit={t('admin.unit.x')} min={0.1} max={5} step={0.05} value={pricing.glazingMultiplier[g]} onCommit={(v) => update((d) => { d.glazingMultiplier[g] = v })} />
            ))}
          </Card>

          <Card title={t('admin.accessories.title')} index="06">
            <Rate label={t('admin.accessories.woodTreatment')} unit={t('admin.unit.eurM2')} value={pricing.accessories.woodTreatmentPerM2} onCommit={(v) => update((d) => { d.accessories.woodTreatmentPerM2 = v })} />
            <Rate label={t('admin.accessories.gutters')} unit="€/m" value={pricing.accessories.guttersPerM} onCommit={(v) => update((d) => { d.accessories.guttersPerM = v })} />
          </Card>

          <Card title={t('admin.extension.title')} help={t('admin.extension.help')} index="07">
            <Rate label={t('admin.extension.deck')} unit={t('admin.unit.eurM2')} value={pricing.extension.deckRatePerM2} onCommit={(v) => update((d) => { d.extension.deckRatePerM2 = v })} />
            <Rate label={t('admin.extension.roof')} unit={t('admin.unit.eurM2')} value={pricing.extension.roofRatePerM2} onCommit={(v) => update((d) => { d.extension.roofRatePerM2 = v })} />
            <Rate label={t('admin.extension.railing')} unit="€/m" value={pricing.extension.railingRatePerM} onCommit={(v) => update((d) => { d.extension.railingRatePerM = v })} />
            <Rate label={t('admin.extension.posts')} unit={t('admin.unit.eurPz')} value={pricing.extension.postRateEach} onCommit={(v) => update((d) => { d.extension.postRateEach = v })} />
          </Card>

          <Card title={t('admin.services.title')} index="08">
            <Rate label={t('admin.services.installation')} unit={t('admin.unit.eurM2')} value={pricing.services.installationPerM2Floor} onCommit={(v) => update((d) => { d.services.installationPerM2Floor = v })} />
            <Rate label={t('admin.services.transport')} unit="€" value={pricing.services.transportFlat} onCommit={(v) => update((d) => { d.services.transportFlat = v })} />
          </Card>

          <section className="rounded-[14px] border border-line bg-paper p-5 shadow-soft xl:col-span-2">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono text-[10px] font-bold tracking-[0.1em] text-faint">09</span>
              <h2 className="font-display text-[16px] font-bold tracking-[-0.025em]">{t('admin.markup.title')}</h2>
            </div>
            <p className="mt-1.5 max-w-prose text-[12px] leading-relaxed text-muted">{t('admin.markup.help')}</p>
            <div className="mt-4 max-w-md">
              <Segmented<MarkupMethod>
                label={t('admin.markup.method')}
                value={pricing.markup.method}
                onChange={(method) => update((d) => { d.markup.method = method })}
                options={[
                  { value: 'on-cost', label: t('price.method.on-cost') },
                  { value: 'margin-on-price', label: t('price.method.margin-on-price') },
                ]}
                columns={1}
              />
              <p className="mt-2 text-[11px] leading-relaxed text-muted">{t(`admin.markup.${pricing.markup.method}.help`)}</p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-3.5 sm:grid-cols-3 xl:grid-cols-4">
              {COST_CATEGORIES.map((c) => (
                <Rate key={c} label={t(`price.cat.${c}`)} unit="%" step={1} max={maxMarkup} value={pricing.markup.percentByCategory[c]} onCommit={(v) => update((d) => { d.markup.percentByCategory[c] = v })} />
              ))}
            </div>
          </section>

          <section className="rounded-[14px] border border-line bg-paper p-5 shadow-soft xl:col-span-2">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono text-[10px] font-bold tracking-[0.1em] text-faint">10</span>
              <h2 className="font-display text-[16px] font-bold tracking-[-0.025em]">{t('admin.vat.title')}</h2>
            </div>
            <p className="mt-1.5 max-w-prose text-[12px] leading-relaxed text-muted">{t('admin.vat.help')}</p>
            <div className="mt-4 grid max-w-xl items-end gap-4 sm:grid-cols-2">
              <Toggle label={t('admin.vat.enabled')} checked={pricing.vat.enabled} onChange={(v) => update((d) => { d.vat.enabled = v })} />
              <Rate label={t('admin.vat.percent')} unit="%" max={100} step={1} value={pricing.vat.percent} onCommit={(v) => update((d) => { d.vat.percent = v })} />
            </div>
          </section>
        </div>
      </main>

      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={t('admin.reset')}
        description={t('admin.resetConfirm')}
        confirmLabel={t('admin.reset')}
        onConfirm={() => { reset(); setError(null); setJustReset(true) }}
        danger
      />
    </div>
  )
}
