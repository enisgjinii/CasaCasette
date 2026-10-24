import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** iOS-style inset group: small caps title above a white rounded list with hairline separators. */
export function Group({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn('mb-5', className)}>
      {title && <h3 className="mb-1.5 px-2 font-display text-[11px] font-bold uppercase tracking-[0.08em] text-faint">{title}</h3>}
      <div className="rounded-[14px] bg-white px-4 py-1 shadow-[0_0_0_0.5px_rgb(0_0_0/0.05)] [&>*+*]:border-t [&>*+*]:border-line">{children}</div>
    </section>
  )
}

/** Row inside a Group. */
export function Row({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('py-2.5', className)}>{children}</div>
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
    <div role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className="flex min-h-11 w-full items-center gap-3 border-t border-line py-2 text-left text-sm first:border-t-0"
        >
          {o.swatch && <span className="size-[18px] shrink-0 rounded-full ring-1 ring-black/15" style={{ background: o.swatch }} aria-hidden />}
          <span className="flex-1">{o.label}</span>
          {value === o.value && <Check size={17} strokeWidth={3} className="text-secondary" aria-hidden />}
        </button>
      ))}
    </div>
  )
}
