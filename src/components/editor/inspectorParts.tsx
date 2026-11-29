import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { t } from '@/lib/i18n'

/** Settings card with a technical section label and inset row dividers. */
export function Group({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn('mb-2 overflow-hidden rounded-xl border border-line bg-paper', className)}>
      {title && (
        <h3 className="px-3 pt-2.5 text-[12px] font-bold text-ink">
          {title}
        </h3>
      )}
      <div className="divide-y divide-line/60 px-3">{children}</div>
    </section>
  )
}

/** Row inside a Group. */
export function Row({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('py-2', className)}>{children}</div>
}

export function RotationField({ value, onCommit }: { value: number; onCommit(degrees: number): void }) {
  return <label className="flex min-w-0 items-center justify-between gap-2 text-xs text-muted">
    {t('viewtool.heading')}
    <input key={value} type="number" defaultValue={value} step="any" className="w-24 rounded-md bg-field px-2 py-1.5 text-sm text-ink"
      onKeyDown={(event) => {
        if (event.key === 'Escape') event.currentTarget.value = String(value)
        if (event.key === 'Escape' || event.key === 'Enter') event.currentTarget.blur()
      }}
      onBlur={(event) => {
        const degrees = event.currentTarget.valueAsNumber
        event.currentTarget.value = String(value)
        if (Number.isFinite(degrees) && degrees !== value) onCommit(degrees)
      }} />
  </label>
}

/** Single-choice list with a check mark (used for coverings, glazing). */
export function ChoiceList<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string; swatch?: string }[]
  onChange(v: T): void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="py-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className="flex min-h-11 w-full items-center gap-3 border-t border-line/60 py-2 text-left text-sm first:border-t-0"
        >
          {o.swatch && <span className="size-[18px] shrink-0 rounded-[5px] ring-1 ring-black/10" style={{ background: o.swatch }} aria-hidden />}
          <span className="flex-1">{o.label}</span>
          {value === o.value && <Check size={16} strokeWidth={3} className="text-secondary" aria-hidden />}
        </button>
      ))}
    </div>
  )
}
