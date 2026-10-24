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
import { formatEUR } from '@/lib/format'
import { t } from '@/lib/i18n'
import { usePricingStore } from '@/store/pricingStore'

type Update = (mutator: (draft: PricingConfig) => void) => void

function Card({ title, help, children }: { title: string; help?: string; children: ReactNode }) {
  return (
    <section className="rounded-[20px] bg-white p-6 shadow-soft">
      <h2 className="text-[17px] font-bold tracking-tight">{title}</h2>
      {help && <p className="mt-1 max-w-prose text-[13px] leading-relaxed text-muted">{help}</p>}
      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3.5 sm:grid-cols-3 xl:grid-cols-4">{children}</div>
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
    <div className="viewer-bg min-h-dvh pb-20">
      <header className="glass sticky top-0 z-20 rounded-none shadow-[0_0.5px_0_rgb(0_0_0/0.1)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <Link to="/configurator" aria-label={t('admin.open')} className="shrink-0"><Wordmark /></Link>
          <DemoBadge />
          <div className="flex-1" />
          <Link to="/configurator" className="inline-flex h-9 items-center gap-2 rounded-full bg-black/5 px-4 text-sm font-bold text-ink hover:bg-black/10">
            <ArrowLeft size={15} aria-hidden />
            {t('admin.open')}
          </Link>
        </div>
        <div role="note" className="flex items-center justify-center gap-2 bg-warn-soft px-4 py-1.5 text-center text-xs font-bold text-warn">
          <ShieldAlert size={14} aria-hidden />
          {t('admin.banner')}
        </div>
      </header>

      <main className="mx-auto mt-8 grid max-w-6xl grid-cols-1 gap-5 px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[34px] font-bold tracking-[-0.03em]">{t('admin.title')}</h1>
            <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-muted">{t('admin.lead')}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-secondary">
              <Check size={14} aria-hidden /> {justReset ? t('admin.resetDone') : t('admin.saved')}
            </span>
            <Button icon={<RotateCcw size={15} />} onClick={() => setConfirm(true)}>{t('admin.reset')}</Button>
          </div>
        </div>

        <div className="sticky top-[92px] z-10 flex flex-wrap items-center justify-between gap-3 glass rounded-[20px] px-5 py-3.5">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-muted">{t('admin.preview')}</p>
            <p className="truncate text-sm font-medium">{config.name} · {config.dimensions.widthM.toFixed(1)} × {config.dimensions.depthM.toFixed(1)} m · {config.wallThicknessMm} mm</p>
          </div>
          <div className="text-right">
            <AnimatedNumber value={breakdown.totalCents} format={formatEUR} className="tnum text-2xl font-semibold tracking-tight" />
            <p className="text-xs text-muted">{breakdown.vatEnabled ? t('sum.priceIncl') : t('sum.priceExcl')}</p>
          </div>
        </div>

        {error && <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{error}</p>}

        <Card title={t('admin.walls.title')} help={t('admin.walls.help')}>
          {WALL_THICKNESSES_MM.map((mm) => (
            <Rate key={mm} label={`${mm} mm`} unit={t('admin.unit.eurM2')} value={pricing.wallRatePerM2[mm]} onCommit={(v) => update((d) => { d.wallRatePerM2[mm] = v })} />
          ))}
        </Card>

        <Card title={t('admin.floor.title')} help={t('admin.floor.help')}>
          {FLOOR_THICKNESSES_MM.map((mm) => (
            <Rate key={mm} label={`${mm} mm`} unit={t('admin.unit.eurM2')} value={pricing.floorRatePerM2[mm]} onCommit={(v) => update((d) => { d.floorRatePerM2[mm] = v })} />
          ))}
        </Card>

        <Card title={t('admin.roof.title')} help={t('admin.roof.help')}>
          {ROOF_TYPES.map((r) => (
            <Rate key={r} label={`${t('admin.roof.structure')}: ${t(`roof.${r}`)}`} unit={t('admin.unit.eurM2')} value={pricing.roofStructureRatePerM2[r]} onCommit={(v) => update((d) => { d.roofStructureRatePerM2[r] = v })} />
          ))}
          {ROOF_COVERINGS.map((c) => (
            <Rate key={c} label={`${t('admin.roof.covering')}: ${t(`roof.${c}`)}`} unit={t('admin.unit.eurM2')} value={pricing.roofCoveringRatePerM2[c]} onCommit={(v) => update((d) => { d.roofCoveringRatePerM2[c] = v })} />
          ))}
        </Card>

        <Card title={t('admin.openings.title')} help={t('admin.openings.help')}>
          {RATE_GROUPS.map((v) => (
            <div key={v} className="col-span-2 grid grid-cols-2 gap-3 sm:col-span-3 sm:grid-cols-subgrid xl:col-span-2">
              <Rate label={`${t(`grp.${v}`)} · ${t('admin.openings.fixed')}`} unit={t('admin.unit.eurPz')} value={pricing.openings[v].fixed} onCommit={(x) => update((d) => { d.openings[v].fixed = x })} />
              <Rate label={`${t(`grp.${v}`)} · ${t('admin.openings.perM2')}`} unit={t('admin.unit.eurM2')} value={pricing.openings[v].perM2} onCommit={(x) => update((d) => { d.openings[v].perM2 = x })} />
            </div>
          ))}
        </Card>

        <Card title={t('admin.glazing.title')} help={t('admin.glazing.help')}>
          {GLAZINGS.map((g) => (
            <Rate key={g} label={t(`fin.glazing.${g}`)} unit={t('admin.unit.x')} min={0.1} max={5} step={0.05} value={pricing.glazingMultiplier[g]} onCommit={(v) => update((d) => { d.glazingMultiplier[g] = v })} />
          ))}
        </Card>

        <Card title={t('admin.accessories.title')}>
          <Rate label={t('admin.accessories.woodTreatment')} unit={t('admin.unit.eurM2')} value={pricing.accessories.woodTreatmentPerM2} onCommit={(v) => update((d) => { d.accessories.woodTreatmentPerM2 = v })} />
          <Rate label={t('admin.accessories.gutters')} unit="€/m" value={pricing.accessories.guttersPerM} onCommit={(v) => update((d) => { d.accessories.guttersPerM = v })} />
        </Card>

        <Card title={t('admin.extension.title')} help={t('admin.extension.help')}>
          <Rate label={t('admin.extension.deck')} unit={t('admin.unit.eurM2')} value={pricing.extension.deckRatePerM2} onCommit={(v) => update((d) => { d.extension.deckRatePerM2 = v })} />
          <Rate label={t('admin.extension.roof')} unit={t('admin.unit.eurM2')} value={pricing.extension.roofRatePerM2} onCommit={(v) => update((d) => { d.extension.roofRatePerM2 = v })} />
          <Rate label={t('admin.extension.railing')} unit="€/m" value={pricing.extension.railingRatePerM} onCommit={(v) => update((d) => { d.extension.railingRatePerM = v })} />
          <Rate label={t('admin.extension.posts')} unit={t('admin.unit.eurPz')} value={pricing.extension.postRateEach} onCommit={(v) => update((d) => { d.extension.postRateEach = v })} />
        </Card>

        <Card title={t('admin.services.title')}>
          <Rate label={t('admin.services.installation')} unit={t('admin.unit.eurM2')} value={pricing.services.installationPerM2Floor} onCommit={(v) => update((d) => { d.services.installationPerM2Floor = v })} />
          <Rate label={t('admin.services.transport')} unit="€" value={pricing.services.transportFlat} onCommit={(v) => update((d) => { d.services.transportFlat = v })} />
        </Card>

        <section className="rounded-[20px] bg-white p-6 shadow-soft">
          <h2 className="text-[17px] font-bold tracking-tight">{t('admin.markup.title')}</h2>
          <p className="mt-1 max-w-prose text-[13px] leading-relaxed text-muted">{t('admin.markup.help')}</p>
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
            <p className="mt-2 text-xs leading-relaxed text-muted">{t(`admin.markup.${pricing.markup.method}.help`)}</p>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3.5 sm:grid-cols-3 xl:grid-cols-4">
            {COST_CATEGORIES.map((c) => (
              <Rate key={c} label={t(`price.cat.${c}`)} unit="%" step={1} max={maxMarkup} value={pricing.markup.percentByCategory[c]} onCommit={(v) => update((d) => { d.markup.percentByCategory[c] = v })} />
            ))}
          </div>
        </section>

        <section className="rounded-[20px] bg-white p-6 shadow-soft">
          <h2 className="text-[17px] font-bold tracking-tight">{t('admin.vat.title')}</h2>
          <p className="mt-1 max-w-prose text-[13px] leading-relaxed text-muted">{t('admin.vat.help')}</p>
          <div className="mt-4 grid max-w-xl items-end gap-4 sm:grid-cols-2">
            <Toggle label={t('admin.vat.enabled')} checked={pricing.vat.enabled} onChange={(v) => update((d) => { d.vat.enabled = v })} />
            <Rate label={t('admin.vat.percent')} unit="%" max={100} step={1} value={pricing.vat.percent} onCommit={(v) => update((d) => { d.vat.percent = v })} />
          </div>
        </section>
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
