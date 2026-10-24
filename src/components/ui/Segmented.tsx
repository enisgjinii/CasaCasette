import * as ToggleGroup from '@radix-ui/react-toggle-group'
import { useId, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface SegmentedOption<T extends string | number> {
  value: T
  label: ReactNode
  sublabel?: ReactNode
  ariaLabel?: string
}

interface Props<T extends string | number> {
  label: string
  value: T
  options: SegmentedOption<T>[]
  onChange(value: T): void
  columns?: number
  className?: string
  hideLabel?: boolean
  size?: 'sm' | 'md'
}

/** iOS-style segmented control. Single choice, never empty. */
export function Segmented<T extends string | number>({ label, value, options, onChange, columns, className, hideLabel, size = 'md' }: Props<T>) {
  const id = useId()
  return (
    <div className={className}>
      <div className={cn('mb-1.5 text-[13px] font-bold text-ink', hideLabel && 'sr-only')} id={id}>
        {label}
      </div>
      <ToggleGroup.Root
        type="single"
        value={String(value)}
        aria-labelledby={id}
        onValueChange={(v) => {
          const opt = options.find((o) => String(o.value) === v)
          if (opt) onChange(opt.value)
        }}
        className="grid gap-0.5 rounded-[10px] bg-field p-[3px]"
        style={{ gridTemplateColumns: `repeat(${columns ?? options.length}, minmax(0, 1fr))` }}
      >
        {options.map((o) => (
          <ToggleGroup.Item
            key={String(o.value)}
            value={String(o.value)}
            aria-label={o.ariaLabel}
            className={cn(
              'flex flex-col items-center justify-center rounded-[8px] px-2 text-center font-bold leading-tight text-muted transition-all duration-150',
              size === 'sm' ? 'min-h-7 text-[12px]' : 'min-h-8 text-[13px]',
              'hover:text-ink data-[state=on]:bg-white data-[state=on]:text-ink data-[state=on]:shadow-[0_1px_3px_rgb(0_0_0/0.14),0_0_0_0.5px_rgb(0_0_0/0.06)]',
            )}
          >
            <span>{o.label}</span>
            {o.sublabel && <span className="text-[11px] font-normal text-faint">{o.sublabel}</span>}
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
    </div>
  )
}
