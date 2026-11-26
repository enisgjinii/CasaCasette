import * as DM from '@radix-ui/react-dropdown-menu'
import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export const MenuRoot = DM.Root

export function MenuTrigger({ children, label, className }: { children: ReactNode; label: string; className?: string }) {
  return (
    <DM.Trigger
      aria-label={label}
      className={cn('flex h-9 items-center gap-1.5 rounded-[9px] px-3 text-[13px] font-bold text-ink outline-none transition-colors hover:bg-black/5 data-[state=open]:bg-black/8', className)}
    >
      {children}
    </DM.Trigger>
  )
}

export function MenuContent({ children, align = 'start', side }: { children: ReactNode; align?: 'start' | 'end'; side?: 'left' | 'bottom' }) {
  return (
    <DM.Portal>
      <DM.Content align={align} side={side} sideOffset={8} collisionPadding={10} className="anim-fade thin-scroll z-[60] max-h-[var(--radix-dropdown-menu-content-available-height)] min-w-[236px] overflow-y-auto overscroll-contain rounded-[14px] border border-line bg-paper p-1.5 text-[13px] text-ink shadow-float">
        {children}
      </DM.Content>
    </DM.Portal>
  )
}

const item = 'flex cursor-pointer select-none items-center gap-2.5 rounded-[8px] px-3 py-1.5 outline-none data-[highlighted]:bg-primary-soft'

export function MenuItem({ children, onSelect, icon }: { children: ReactNode; onSelect(): void; icon?: ReactNode }) {
  return (
    <DM.Item onSelect={onSelect} className={item}>
      {icon && <span className="text-muted" aria-hidden>{icon}</span>}
      {children}
    </DM.Item>
  )
}

export function MenuCheck({ children, checked, onChange }: { children: ReactNode; checked: boolean; onChange(v: boolean): void }) {
  return (
    <DM.CheckboxItem checked={checked} onCheckedChange={onChange} onSelect={(e) => e.preventDefault()} className={item}>
      <span className="grid size-4 place-items-center">
        <DM.ItemIndicator>
          <Check size={15} className="text-secondary" strokeWidth={3} />
        </DM.ItemIndicator>
      </span>
      {children}
    </DM.CheckboxItem>
  )
}

export function MenuRadio<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange(v: T): void }) {
  return (
    <DM.RadioGroup value={value} onValueChange={(v) => onChange(v as T)}>
      {options.map((o) => (
        <DM.RadioItem key={o.value} value={o.value} className={item}>
          <span className="grid size-4 place-items-center">
            <DM.ItemIndicator>
              <Check size={15} className="text-secondary" strokeWidth={3} />
            </DM.ItemIndicator>
          </span>
          {o.label}
        </DM.RadioItem>
      ))}
    </DM.RadioGroup>
  )
}

export const MenuSeparator = () => <DM.Separator className="my-1.5 h-px bg-line" />
