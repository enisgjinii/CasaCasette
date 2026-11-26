import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/cn'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size = 'sm' | 'md' | 'lg'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  icon?: ReactNode
}

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-forest text-paper hover:bg-deep active:bg-ink disabled:bg-[#b6bfa8] disabled:text-white/80',
  secondary: 'bg-field text-ink ring-1 ring-inset ring-black/[0.04] hover:bg-[#e7e1d2] active:bg-[#ddd6c4]',
  ghost: 'text-ink hover:bg-black/5 active:bg-black/10',
  danger: 'bg-danger text-white hover:bg-[#a32341]',
}
const SIZES: Record<Size, string> = {
  sm: 'h-8 px-3.5 text-[12.5px] gap-1.5',
  md: 'h-10 px-5 text-sm gap-2',
  lg: 'h-12 px-7 text-[15px] gap-2.5',
}

export function Button({ variant = 'secondary', size = 'md', icon, className, children, type = 'button', ...rest }: Props) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center rounded-[10px] font-bold tracking-[-0.01em] transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  )
}
