import { levelsOf, floorPlacements } from '@/domain/building/levels'
import { floorPlanSvg } from '@/domain/building/planExport'
import { floorLabel } from '@/lib/floorLabel'
import { ArrowLeft, Copy, Download, Printer, RotateCcw, TriangleAlert } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Wordmark, DemoBadge } from '@/components/layout/Wordmark'
import { Disclaimer } from '@/components/pricing/Disclaimer'
import { PriceBreakdown } from '@/components/pricing/PriceBreakdown'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/Dialog'
import { ContactForm } from '@/components/quote/ContactForm'
import { QuoteSnapshot } from '@/components/quote/QuoteSnapshot'
import { ModelThumb } from '@/components/catalog/ModelThumb'
import { Toggle } from '@/components/ui/Toggle'
import { EMPTY_CONTACT, type Contact } from '@/lib/contact'
import { openingLabel, presetOf } from '@/data/openingCatalog'
import { configReference } from '@/domain/cabin/reference'
import { invalidOpeningCount } from '@/domain/validation/validate'
import { useEstimate } from '@/hooks/useEstimate'
import { downloadProject } from '@/lib/download'
import { formatDateTime, formatEUR, formatM, formatM2, formatNumber } from '@/lib/format'
import { t } from '@/lib/i18n'
import { useProjectStore } from '@/store/projectStore'
import { useViewerStore } from '@/store/viewerStore'

function Block({ title, index, children }: { title: string; index: string; children: React.ReactNode }) {
  return (
    <section className="break-inside-avoid border-t border-line py-7">
      <div className="mb-4 flex items-center gap-3">
        <span className="font-mono text-[10px] font-bold tracking-[0.12em] text-faint">{index}</span>
        <h2 className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-ink">{title}</h2>
        <span aria-hidden className="h-px flex-1 bg-line" />
      </div>
      {children}
    </section>
  )
}

function Pair({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line/70 py-2 text-[13px] last:border-b-0">
      <dt className="text-muted">{label}</dt>
      <dd className="tnum text-right font-semibold">{value}</dd>
    </div>
  )
}

export default function QuotePage() {
  const est = useEstimate()
  const { config, quantities: q, breakdown, validation } = est
  const reset = useProjectStore((s) => s.reset)
  const showCosts = useViewerStore((s) => s.showCosts)
  const setShowCosts = useViewerStore((s) => s.setShowCosts)
  const [confirm, setConfirm] = useState(false)
  const [contact, setContact] = useState<Contact>(EMPTY_CONTACT)
  const [snapshotDone, setSnapshotDone] = useState(false)
  const [params] = useSearchParams()
  useEffect(() => {
    if (params.get('print') !== '1' || !snapshotDone) return
    const id = setTimeout(() => window.print(), 400)
    return () => clearTimeout(id)
  }, [params, snapshotDone])
  const [copied, setCopied] = useState(false)
  const issued = useMemo(() => new Date(), [])
  const ref = configReference(config)
  const invalid = invalidOpeningCount(validation) + validation.issues.filter((i) => i.code.startsWith('building-') && i.severity === 'error').length
  const d = config.dimensions
  const floors = levelsOf(config).floors
  const allOpenings = floors.flatMap((f, index) => f.openings.map((o) => ({ ...o, floorName: floorLabel(f.name, index) })))

  const summary = [
    `${t('quote.title')} — ${config.name}`,
    `${t('quote.reference')}: ${ref} · ${formatDateTime(issued)}`,
    `${t('sum.size')}: ${formatM(d.widthM)} × ${formatM(d.depthM)} × ${formatM(d.wallHeightM)} (${formatM2(q.floorAreaM2)})`,
    `${t('sum.walls')}: ${config.wallThicknessMm} mm`,
    `${t('sum.roof')}: ${t(`roof.${config.roof.type}`)}, ${formatNumber(config.roof.pitchDeg, 1)}°, ${t(`roof.${config.roof.covering}`)}`,
    `${t('quote.openings')}: ${t('sum.componentsValue', { doors: q.doorCount, windows: q.windowCount })}`,
    `${t('price.total')}: ${formatEUR(breakdown.totalCents)} (${breakdown.vatEnabled ? t('sum.priceIncl') : t('sum.priceExcl')})`,
    t('price.disclaimer'),
  ].join('\n')

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summary)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt(t('quote.copy'), summary)
    }
  }

  return (
    <div className="viewer-bg min-h-dvh pb-16">
      <header className="no-print sticky top-0 z-20 border-b border-line bg-paper/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-2 px-4 py-2.5 sm:px-6">
          <Link to="/configurator" className="inline-flex h-9 items-center gap-2 rounded-[8px] px-2.5 text-[13px] font-bold text-muted transition-colors hover:bg-black/5 hover:text-ink">
            <ArrowLeft size={15} aria-hidden />
            {t('quote.back')}
          </Link>
          <div className="flex-1" />
          <Button size="sm" icon={<Copy size={14} />} onClick={copy}>
            {copied ? t('quote.copied') : t('quote.copy')}
          </Button>
          <Button size="sm" icon={<Download size={14} />} onClick={() => downloadProject(config)}>
            {t('quote.download')}
          </Button>
          <Button size="sm" variant="primary" icon={<Printer size={14} />} onClick={() => window.print()}>
            {t('quote.print')}
          </Button>
        </div>
      </header>

      <main className="print-sheet mx-auto mt-6 max-w-4xl rounded-[20px] border border-line bg-white px-5 py-8 shadow-soft sm:px-10 sm:py-10">
        <div className="flex flex-wrap items-start justify-between gap-6 border-b border-line pb-7">
          <div className="min-w-0">
            <Wordmark />
            <p className="eyebrow mt-7">{t('quote.kicker')}</p>
            <h1 className="mt-2 font-display text-[34px] font-bold leading-none tracking-[-0.045em] sm:text-[42px]">{t('quote.title')}</h1>
            <p className="mt-3 text-[13px] leading-relaxed text-muted">{t('price.notBinding')}</p>
          </div>

          <div className="w-full rounded-[12px] border border-line bg-wash/70 p-4 sm:w-[260px]">
            <p className="eyebrow">{t('price.total')}</p>
            <p className="tnum mt-1 font-display text-[28px] font-bold leading-none tracking-[-0.04em]">{formatEUR(breakdown.totalCents)}</p>
            <p className="mt-1 text-[11px] text-muted">{breakdown.vatEnabled ? t('sum.priceIncl') : t('sum.priceExcl')}</p>
            <dl className="mt-4 space-y-1.5 border-t border-line pt-3 text-[11px]">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">{t('quote.reference')}</dt>
                <dd className="font-mono font-bold text-ink">{ref}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">{t('quote.date')}</dt>
                <dd className="text-right font-semibold text-ink">{formatDateTime(issued)}</dd>
              </div>
            </dl>
            <div className="mt-3">
              <DemoBadge />
            </div>
          </div>
        </div>

        <dl className="grid gap-x-8 border-b border-line py-4 sm:grid-cols-2">
          <Pair label={t('quote.project')} value={config.name || '—'} />
          <Pair label={t('quote.reference')} value={ref} />
        </dl>

        {invalid > 0 && (
          <p role="alert" className="mt-5 flex gap-2 rounded-[10px] bg-danger-soft px-3.5 py-3 text-sm text-danger ring-1 ring-danger/20">
            <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />
            {t('quote.warning')}
          </p>
        )}

        <div className="mt-6 rounded-[14px] border border-line bg-wash/40 p-2">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="eyebrow">3D · {config.name}</span>
            <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">{formatM(d.widthM, 1)} × {formatM(d.depthM, 1)}</span>
          </div>
          <QuoteSnapshot config={config} onReady={() => setSnapshotDone(true)} />
        </div>

        {(contact.name || contact.email || contact.phone || contact.notes) && (
          <Block title={t('quote.contactPrinted')} index="00">
            <dl className="grid gap-x-8 sm:grid-cols-2">
              {contact.name && <Pair label={t('contact.name')} value={contact.name} />}
              {contact.email && <Pair label={t('contact.email')} value={contact.email} />}
              {contact.phone && <Pair label={t('contact.phone')} value={contact.phone} />}
            </dl>
            {contact.notes && <p className="mt-2 whitespace-pre-wrap text-sm">{contact.notes}</p>}
          </Block>
        )}

        <Block title={t('quote.config')} index="01">
          <dl className="grid gap-x-8 sm:grid-cols-2">
            <Pair label={t('dim.width')} value={formatM(d.widthM)} />
            <Pair label={t('dim.depth')} value={formatM(d.depthM)} />
            <Pair label={t('dim.height')} value={formatM(d.wallHeightM)} />
            <Pair label={t('dim.totalHeight')} value={formatM(q.totalHeightM)} />
            <Pair label={t('sum.walls')} value={`${config.wallThicknessMm} mm`} />
            <Pair label={t('quote.corner')} value={t(`corner.${config.cornerJoint}`)} />
            <Pair label={t('fin.floor')} value={`${config.finishes.floorThicknessMm} mm`} />
            <Pair label={t('sum.roof')} value={`${t(`roof.${config.roof.type}`)} · ${formatNumber(config.roof.pitchDeg, 1)}° · ${formatM(config.roof.overhangM)}`} />
            {config.extension && (
              <Pair label={t('ext.group')} value={`${t(`ext.type.${config.extension.type}`)} · ${formatM(config.extension.widthM)} × ${formatM(config.extension.depthM)} · ${t(`wallName.${config.extension.wall}Long`)}`} />
            )}
            <Pair label={t('fin.glazing')} value={t(`fin.glazing.${config.finishes.glazing}`)} />
          </dl>
        </Block>

        <Block title={t('quote.openings')} index="02">
          {allOpenings.length === 0 ? (
            <p className="text-sm text-muted">{t('quote.noOpenings')}</p>
          ) : (
            <ul className="grid gap-x-8 sm:grid-cols-2">
              {allOpenings.map((o) => (
                <li key={o.id} className="flex items-center gap-3 break-inside-avoid border-b border-line/70 py-2.5 text-sm">
                  <ModelThumb preset={presetOf(o.variant)} className="size-11 shrink-0" />
                  <span className="min-w-0">
                    <span className="font-bold">{o.floorName} · {openingLabel(o.variant)}</span>{' '}
                    <span className="text-muted">
                      · {t(`wallName.${o.wall}Long`)} · {formatNumber(o.widthM)} × {formatNumber(o.heightM)} m
                    </span>
                    <span className="tnum block text-[11px] text-muted">
                      {t('quote.position', { offset: formatM(o.offsetM), sill: formatM(o.kind === 'door' ? 0 : o.sillHeightM) })}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Block>

        <Block title={t('quote.materials')} index="03">
          <dl className="grid gap-x-8 sm:grid-cols-2">
            <Pair label={t('fin.tone')} value={t(`fin.tone.${config.finishes.woodTone}`)} />
            <Pair label={t('roof.covering')} value={t(`roof.${config.roof.covering}`)} />
            <Pair label={t('fin.frame')} value={t(`fin.frame.${config.finishes.frame}`)} />
            <Pair label={t('fin.glassTint')} value={t(`fin.glassTint.${config.finishes.glassTint}`)} />
            <Pair
              label={t('quote.accessories')}
              value={[
                config.accessories.woodTreatment && t('acc.woodTreatment'),
                config.accessories.gutters && t('acc.gutters'),
                config.accessories.installation && t('acc.installation'),
              ].filter(Boolean).join(', ') || t('quote.none')}
            />
          </dl>
        </Block>

        <Block title={t('arch.floorPlans')} index="04">
          {floorPlacements(config).map(({ floor, elevationM }, index) => (
            <section key={floor.id} className="break-inside-avoid py-4 print:break-before-page">
              <h3 className="text-base font-semibold">{floorLabel(floor.name, index)} · +{formatM(elevationM)}</h3>
              <p className="mt-1 text-xs text-muted">{formatM(floor.dimensions.widthM)} × {formatM(floor.dimensions.depthM)} · {t('dim.height')}: {formatM(floor.dimensions.wallHeightM)} · {t('floors.slab')}: {Math.round(floor.slabThicknessM * 100)} cm</p>
              <img className="mt-3 w-full" alt={floorLabel(floor.name, index)} src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(floorPlanSvg(config, floor, floorLabel(floor.name, index), t('arch.concept')))}`} />
              <p className="text-xs text-muted">{t('arch.concept')}</p>
            </section>
          ))}
        </Block>

        <Block title={t('quote.quantities')} index="05">
          <dl className="grid gap-x-8 sm:grid-cols-2">
            <Pair label={t('sum.floorArea')} value={formatM2(q.floorAreaM2)} />
            <Pair label={t('sum.netWalls')} value={formatM2(q.netWallAreaM2)} />
            <Pair label={t('quote.grossWalls')} value={formatM2(q.grossWallAreaM2)} />
            <Pair label={t('quote.openingsArea')} value={formatM2(q.openingsAreaM2)} />
            <Pair label={t('sum.roofArea')} value={formatM2(q.roofSurfaceAreaM2)} />
            <Pair label={t('quote.perimeter')} value={formatM(q.perimeterM)} />
          </dl>
        </Block>

        <Block title={t('quote.breakdown')} index="06">
          <PriceBreakdown breakdown={breakdown} internal={showCosts} />
          <div className="no-print mt-4 rounded-[10px] bg-wash px-3 py-1.5">
            <Toggle label={t('sum.internalView')} hint={t('sum.internalHint')} checked={showCosts} onChange={setShowCosts} />
          </div>
        </Block>

        {config.building && config.building.floors.length > 1 && <p className="mb-4 text-xs leading-relaxed text-muted">{t('arch.priceScope')}</p>}
        <Disclaimer binding className="mt-2" />
        <p className="mt-4 text-xs leading-relaxed text-muted">{t('quote.future')}</p>

        <section className="no-print mt-8 border-t border-line pt-6" aria-label={t('quote.contact')}>
          <div className="mb-4 flex items-center gap-3">
            <span className="font-mono text-[10px] font-bold text-faint">07</span>
            <h2 className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-ink">{t('quote.contact')}</h2>
            <span aria-hidden className="h-px flex-1 bg-line" />
          </div>
          <ContactForm onChange={setContact} />
        </section>

        <div className="no-print mt-8 border-t border-line pt-6">
          <Button variant="secondary" icon={<RotateCcw size={14} />} onClick={() => setConfirm(true)}>
            {t('quote.reset')}
          </Button>
        </div>
      </main>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={t('toolbar.resetTitle')}
        description={t('toolbar.resetBody')}
        confirmLabel={t('toolbar.resetConfirm')}
        onConfirm={reset}
        danger
      />
    </div>
  )
}
