import { cn } from '@/lib/cn'
import { t } from '@/lib/i18n'

/** Concept wordmark in the site's green. The official CasaCasette logo is not used until approved assets are supplied. */
export function Wordmark({ className, hideText }: { className?: string; hideText?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
        <rect width="32" height="32" rx="9" fill="#3C5E00" />
        <path d="M6 17 16 8l10 9" fill="none" stroke="#9EBC05" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M9.5 16v8h13v-8" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinejoin="round" />
      </svg>
      {!hideText && <span className="font-display text-[16px] font-bold tracking-tight text-ink">{t('app.name')}</span>}
    </span>
  )
}

export function DemoBadge({ className }: { className?: string }) {
  return (
    <span
      title={t('app.poc')}
      className={cn('items-center rounded-full bg-primary-soft px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-secondary', className ?? 'inline-flex')}
    >
      {t('app.demoBadge')}
    </span>
  )
}
