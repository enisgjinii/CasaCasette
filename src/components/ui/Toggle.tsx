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
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer text-sm text-ink">
        {label}
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </label>
      <Switch.Root
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
        className="relative h-[26px] w-[44px] shrink-0 rounded-full bg-[#d9d9d9] transition-colors data-[state=checked]:bg-primary"
      >
        <Switch.Thumb className="block size-[22px] translate-x-[2px] rounded-full bg-white shadow-[0_1px_3px_rgb(0_0_0/0.3)] transition-transform data-[state=checked]:translate-x-[20px]" />
      </Switch.Root>
    </div>
  )
}
