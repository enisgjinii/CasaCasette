import { Info } from 'lucide-react'
import { cn } from '@/lib/cn'
import { t } from '@/lib/i18n'

export function Disclaimer({ className, binding }: { className?: string; binding?: boolean }) {
  return (
    <div className={cn('flex gap-2 rounded-[9px] border border-warn/20 bg-warn-soft px-3 py-2.5 text-[11px] leading-relaxed text-warn', className)}>
      <Info size={13} className="mt-[1px] shrink-0" aria-hidden="true" />
      <p>
        {t('price.disclaimer')}
        {binding && <> {t('price.notBinding')}</>}
      </p>
    </div>
  )
}
