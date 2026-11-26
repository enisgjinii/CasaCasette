import { useEffect, useId, useState } from 'react'
import { cn } from '@/lib/cn'
import { formatNumber, parseDecimal } from '@/lib/format'
import { t } from '@/lib/i18n'

interface Props {
  label: string
  unit: string
  value: number
  min: number
  max: number
  step: number
  decimals?: number
  onCommit(value: number): void
  /** Hide the visible label (still exposed to assistive tech). */
  compact?: boolean
  disabled?: boolean
  className?: string
}

/**
 * Precise numeric input. Valid numbers apply immediately; invalid or out-of-range text is never
 * applied — it shows a specific message and reverts on blur, so the model can never break.
 */
export function NumberField({ label, unit, value, min, max, step, decimals = 2, onCommit, compact, disabled, className }: Props) {
  const id = useId()
  const [draft, setDraft] = useState(() => formatNumber(value, decimals))
  const [focused, setFocused] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!focused) setDraft(formatNumber(value, decimals))
  }, [value, decimals, focused])

  const rangeMessage = t('dim.range', { min: formatNumber(min, decimals), max: formatNumber(max, decimals), unit })

  const apply = (text: string) => {
    setDraft(text)
    const n = parseDecimal(text)
    if (Number.isNaN(n)) return setError(t('dim.invalidNumber'))
    if (n < min - 1e-9 || n > max + 1e-9) return setError(rangeMessage)
    setError(null)
    onCommit(n)
  }

  const nudge = (dir: 1 | -1) => {
    const base = Number.isNaN(parseDecimal(draft)) ? value : parseDecimal(draft)
    const next = Math.min(max, Math.max(min, Math.round((base + dir * step) / step) * step))
    apply(formatNumber(next, decimals))
  }

  return (
    <div className={cn('min-w-0', className)}>
      <label htmlFor={id} className={cn('mb-1 block text-[13px] font-bold text-ink', compact && 'sr-only')}>
        {label}
      </label>
      <div
        className={cn(
          'flex h-9 items-center rounded-[8px] px-2.5 ring-1 ring-inset transition-shadow',
          error ? 'bg-danger-soft ring-danger' : 'bg-field ring-black/[0.035] focus-within:bg-paper focus-within:ring-2 focus-within:ring-secondary',
          disabled && 'opacity-60',
        )}
      >
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          disabled={disabled}
          value={draft}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          onChange={(e) => apply(e.target.value)}
          onFocus={(e) => {
            setFocused(true)
            e.currentTarget.select()
          }}
          onBlur={() => {
            setFocused(false)
            setError(null)
            setDraft(formatNumber(value, decimals))
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault()
              nudge(e.key === 'ArrowUp' ? 1 : -1)
            } else if (e.key === 'Enter') e.currentTarget.blur()
          }}
          className="tnum w-full min-w-0 bg-transparent text-right font-mono text-[13px] font-bold text-ink outline-none"
        />
        <span aria-hidden="true" className="ml-1.5 shrink-0 font-mono text-[11px] text-faint">
          {unit}
        </span>
      </div>
      {error && (
        <p id={`${id}-err`} role="alert" className="mt-1 text-xs leading-snug text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
