import * as ToggleGroup from '@radix-ui/react-toggle-group'
import { motion, useReducedMotion } from 'motion/react'
import { useId, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { useViewerStore } from '@/store/viewerStore'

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

/** Compact segmented control. Single choice, never empty. */
export function Segmented<T extends string | number>({ label, value, options, onChange, columns, className, hideLabel, size = 'md' }: Props<T>) {
  const id = useId()
  const animations = useViewerStore((s) => s.animations)
  const reduced = useReducedMotion() || !animations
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
        className="grid gap-0.5 rounded-[10px] bg-field p-[3px] ring-1 ring-inset ring-black/[0.045]"
        style={{ gridTemplateColumns: `repeat(${columns ?? options.length}, minmax(0, 1fr))` }}
      >
        {options.map((o) => (
          <ToggleGroup.Item
            key={String(o.value)}
            value={String(o.value)}
            aria-label={o.ariaLabel}
            className={cn(
              'flex flex-col items-center justify-center rounded-[7px] px-2 text-center font-bold leading-tight text-muted relative transition-colors duration-150 active:scale-[0.97] motion-reduce:active:scale-100',
              size === 'sm' ? 'min-h-7 text-[11.5px]' : 'min-h-8 text-[12.5px]',
              'hover:text-ink data-[state=on]:text-ink',
            )}
          >
            {/* One highlight per control, which slides to the newly chosen option. */}
            {o.value === value && <motion.span aria-hidden layoutId={`${id}-pill`} transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 38 }}
              className="absolute inset-0 rounded-[7px] bg-paper shadow-[0_1px_2px_rgb(25_28_20/0.12),0_0_0_0.5px_rgb(25_28_20/0.05)]" />}
            <span className="relative">{o.label}</span>
            {o.sublabel && <span className="relative text-[11px] font-normal text-faint">{o.sublabel}</span>}
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
    </div>
  )
}
