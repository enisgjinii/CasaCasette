import { Info } from 'lucide-react'
import { cn } from '@/lib/cn'
import { t } from '@/lib/i18n'

export function Disclaimer({ className, binding }: { className?: string; binding?: boolean }) {
  return (
    <div className={cn('flex gap-2 rounded-xl bg-warn-soft px-3 py-2.5 text-xs leading-relaxed text-warn ring-1 ring-warn/25', className)}>
      <Info size={14} className="mt-[1px] shrink-0" aria-hidden="true" />
      <p>
        {t('price.disclaimer')}
        {binding && <> {t('price.notBinding')}</>}
      </p>
    </div>
  )
}
