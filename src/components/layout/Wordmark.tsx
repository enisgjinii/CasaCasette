import { cn } from '@/lib/cn'
import { t } from '@/lib/i18n'

export function Wordmark({ className, hideText }: { className?: string; hideText?: boolean }) {
  return (
    <span className={cn('inline-flex items-center', className)}>
      <img
        src="/brand/casacasette-logo.jpg"
        alt={hideText ? '' : t('app.name')}
        aria-hidden={hideText || undefined}
        className="h-9 w-40 object-contain object-left"
      />
    </span>
  )
}

export function DemoBadge({ className }: { className?: string }) {
  return (
    <span
      title={t('app.poc')}
      className={cn('items-center gap-1.5 rounded-full border border-line bg-paper px-2.5 py-1 font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-muted', className ?? 'inline-flex')}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-primary" />
      {t('app.demoBadge')}
    </span>
  )
}
