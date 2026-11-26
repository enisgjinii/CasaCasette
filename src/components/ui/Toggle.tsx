import * as Switch from '@radix-ui/react-switch'
import { useId, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface Props {
  label: string
  checked: boolean
  onChange(checked: boolean): void
  hint?: ReactNode
  disabled?: boolean
}

/** iOS-style switch row. */
export function Toggle({ label, checked, onChange, hint, disabled }: Props) {
  const id = useId()
  return (
    <div className={cn('flex min-h-11 items-center justify-between gap-3 py-1.5', disabled && 'opacity-55')}>
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer text-[13px] text-ink">
        {label}
        {hint && <span className="mt-0.5 block text-[11px] leading-snug text-muted">{hint}</span>}
      </label>
      <Switch.Root
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
        className="relative h-[26px] w-[44px] shrink-0 rounded-full bg-[#d8d2c2] transition-colors data-[state=checked]:bg-forest"
      >
        <Switch.Thumb className="block size-[22px] translate-x-[2px] rounded-full bg-paper shadow-[0_1px_3px_rgb(25_28_20/0.3)] transition-transform data-[state=checked]:translate-x-[20px]" />
      </Switch.Root>
    </div>
  )
}
