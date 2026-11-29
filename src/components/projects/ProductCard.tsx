import { ChevronDown, ChevronLeft, ChevronRight, FileText, ImageOff } from 'lucide-react'
import { useState } from 'react'
import { SITE_SPECS_READ_AT, siteSpec } from '@/data/siteProduct'
import type { OfficialProduct } from '@/data/templates'
import { cn } from '@/lib/cn'
import { t, type TranslationKey } from '@/lib/i18n'

function SpecTable({ rows }: { rows: string[][] }) {
  return (
    <dl lang="it" className="divide-y divide-black/[0.06] text-[12px]">
      {rows.map(([label, value]) => (
        <div key={label} className="grid grid-cols-[7rem_1fr] gap-2 py-1.5">
          <dt className="text-muted">{label}</dt>
          <dd className="font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

const arrow = 'absolute top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-white/80 text-ink shadow-soft backdrop-blur-md transition-opacity hover:bg-white [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus-visible:!opacity-100'

/** One photo at a time. Photos the site fails to serve are dropped instead of showing a broken image. */
function Gallery({ photos, name }: { photos: string[]; name: string }) {
  const [failed, setFailed] = useState<readonly string[]>([])
  const [loaded, setLoaded] = useState<readonly string[]>([])
  const [index, setIndex] = useState(0)
  const usable = photos.filter((photo) => !failed.includes(photo))
  const current = usable.length ? Math.min(index, usable.length - 1) : 0
  const photo = usable[current]
  const step = (by: number) => setIndex((current + by + usable.length) % usable.length)

  return (
    <div className="group relative aspect-[4/3] overflow-hidden bg-field">
      {photo ? (
        <>
          {!loaded.includes(photo) && <div aria-hidden className="absolute inset-0 animate-pulse bg-black/[0.05] motion-reduce:animate-none" />}
          <img key={photo} src={photo} alt={name} loading="lazy" decoding="async"
            onLoad={() => setLoaded((list) => [...list, photo])}
            onError={() => setFailed((list) => [...list, photo])}
            className={cn('relative size-full object-cover transition-opacity duration-300', loaded.includes(photo) ? 'opacity-100' : 'opacity-0')} />
        </>
      ) : (
        <div className="flex size-full flex-col items-center justify-center gap-2 text-faint">
          <ImageOff size={22} aria-hidden />
          <span className="text-[12px]">{t('site.noPhoto')}</span>
        </div>
      )}
      {usable.length > 1 && (
        <>
          <button type="button" aria-label={t('site.prev')} onClick={() => step(-1)} className={cn(arrow, 'left-2')}><ChevronLeft size={17} aria-hidden /></button>
          <button type="button" aria-label={t('site.next')} onClick={() => step(1)} className={cn(arrow, 'right-2')}><ChevronRight size={17} aria-hidden /></button>
          <span className="absolute bottom-2 right-2 rounded-full bg-black/55 px-2 py-0.5 text-[10.5px] font-bold tabular-nums text-white backdrop-blur-md">{current + 1} / {usable.length}</span>
        </>
      )}
    </div>
  )
}

/** A website product: its photos, the figures its page publishes and the load action. */
export function ProductCard({ product, onCustomize }: { product: OfficialProduct; onCustomize(): void }) {
  const spec = siteSpec(product.id)
  const [open, setOpen] = useState(false)
  // Corner (pentagonal) cabins cannot be drawn by the rectangular model.
  const corner = /angol/i.test(`${product.name} ${product.image}`)
  // A planter has no walls or roof, so there is nothing the cabin configurator can build from it.
  const unsupported = product.id === 'fioriera-12x12'
  const summary = [spec?.external, spec?.area].filter(Boolean).join(' · ')

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-[20px] bg-white shadow-soft ring-1 ring-black/[0.06] transition-shadow duration-200 hover:shadow-float">
      <Gallery photos={spec?.images.length ? spec.images : [product.image]} name={product.name} />
      <div className="flex flex-1 flex-col p-4">
        <span className="text-[11px] font-semibold text-faint">{t(`tpl.filter.${product.category}` as TranslationKey)}</span>
        <h3 className="mt-0.5 font-display text-[15px] font-bold leading-snug tracking-[-0.01em]">{product.name}</h3>
        {summary && <p lang="it" className="mt-1 text-[12px] text-muted">{summary}</p>}
        {corner && <p className="mt-2 rounded-[10px] bg-warn-soft px-2.5 py-1.5 text-[11px] text-warn">{t('site.corner')}</p>}
        {unsupported && <p className="mt-2 rounded-[10px] bg-warn-soft px-2.5 py-1.5 text-[11px] text-warn">{t('site.unsupported')}</p>}
        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex h-9 items-center gap-1 text-[12.5px] font-bold text-secondary">
            {t('site.details')}
            <ChevronDown size={14} aria-hidden className={cn('transition-transform duration-200', open && 'rotate-180')} />
          </button>
          <button type="button" onClick={onCustomize} disabled={unsupported} className="disabled:cursor-not-allowed disabled:opacity-40 h-9 rounded-full bg-deep px-4 text-[12.5px] font-bold text-paper transition-transform active:scale-[0.97]">{t('tpl.customize')}</button>
        </div>
        {open && (
          <div className="mt-3 border-t border-black/[0.06] pt-2">
            {spec && <SpecTable rows={spec.table} />}
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-[12px] font-bold text-secondary">
              {spec?.sheets.map((sheet, i) => (
                <a key={sheet} href={sheet} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5">
                  <FileText size={13} aria-hidden />
                  {t('site.sheet')}{spec.sheets.length > 1 ? ` ${i + 1}` : ''}
                </a>
              ))}
              <a href={product.sourceUrl} target="_blank" rel="noreferrer">{t('tpl.source')}</a>
            </div>
            {spec && <p className="mt-2 text-[10.5px] text-faint">{t('site.note', { date: SITE_SPECS_READ_AT })}</p>}
          </div>
        )}
      </div>
    </article>
  )
}
