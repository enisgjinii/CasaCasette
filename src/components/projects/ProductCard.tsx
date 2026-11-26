import { FileText } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { SITE_SPECS_READ_AT, siteSpec } from '@/data/siteProduct'
import type { OfficialProduct } from '@/data/templates'
import { cn } from '@/lib/cn'
import { t, type TranslationKey } from '@/lib/i18n'

function SpecTable({ rows }: { rows: string[][] }) {
  return (
    <dl lang="it" className="mt-2 divide-y divide-line/70 text-[11.5px]">
      {rows.map(([label, value]) => (
        <div key={label} className="grid grid-cols-[6.5rem_1fr] gap-2 py-1">
          <dt className="font-bold">{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** A website product: its photo gallery, the figures its page publishes and the load action. */
export function ProductCard({ product, onCustomize }: { product: OfficialProduct; onCustomize(): void }) {
  const spec = siteSpec(product.id)
  const photos = spec?.images.length ? spec.images : [product.image]
  const [index, setIndex] = useState(0)
  // Corner (pentagonal) cabins cannot be drawn by the rectangular model.
  const corner = /angol|padova/i.test(`${product.name} ${product.image}`)

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-[14px] border border-line bg-paper shadow-soft transition-shadow hover:shadow-float">
      <img src={photos[index]} alt={product.name} loading="lazy" className="aspect-[4/3] w-full bg-field object-cover" />
      {photos.length > 1 && (
        <div className="flex gap-1 overflow-x-auto px-2 pt-2 [scrollbar-width:thin]">
          {photos.map((photo, i) => (
            <button key={photo} type="button" aria-label={t('site.photo', { n: i + 1 })} aria-pressed={i === index} onClick={() => setIndex(i)}
              className={cn('size-11 shrink-0 overflow-hidden rounded-md ring-2', i === index ? 'ring-secondary' : 'ring-transparent opacity-70 hover:opacity-100')}>
              {/* Thumbnails only load as they scroll into view; the site hosts the files. */}
              <img src={photo.replace('/gallery_images/', '/gallery_image_thumbnail/')} alt="" loading="lazy" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-1 flex-col p-3.5">
        <span className="text-[11px] font-bold text-muted">{t(`tpl.filter.${product.category}` as TranslationKey)}</span>
        <h3 className="mt-0.5 font-display text-[14px] font-bold leading-snug">{product.name}</h3>
        {spec && spec.table.length > 0 && (
          <>
            <SpecTable rows={spec.table.slice(0, 4)} />
            {spec.table.length > 4 && (
              <details className="group mt-1">
                <summary className="cursor-pointer list-none py-1 text-[11.5px] font-bold text-secondary">{t('site.allSpecs')}</summary>
                <SpecTable rows={spec.table.slice(4)} />
              </details>
            )}
          </>
        )}
        {spec?.sheets.map((sheet, i) => (
          <a key={sheet} href={sheet} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-1.5 text-[11.5px] font-bold text-secondary underline underline-offset-2">
            <FileText size={13} aria-hidden />
            {t('site.sheet')}{spec.sheets.length > 1 ? ` ${i + 1}` : ''}
          </a>
        ))}
        {corner && <p className="mt-2 rounded-md bg-warn-soft px-2 py-1.5 text-[11px] text-warn">{t('site.corner')}</p>}
        {spec && <p className="mt-2 text-[10.5px] text-faint">{t('site.note', { date: SITE_SPECS_READ_AT })}</p>}
        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
          <a href={product.sourceUrl} target="_blank" rel="noreferrer" className="text-[11px] font-semibold text-muted underline underline-offset-2">{t('tpl.source')}</a>
          <Button size="sm" variant="primary" onClick={onCustomize}>{t('tpl.customize')}</Button>
        </div>
      </div>
    </article>
  )
}
