import * as RadixDialog from '@radix-ui/react-dialog'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { t } from '@/lib/i18n'
import { Button } from './Button'

interface ConfirmProps {
  open: boolean
  onOpenChange(open: boolean): void
  title: string
  description: string
  confirmLabel: string
  onConfirm(): void
  danger?: boolean
}

export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel, onConfirm, danger }: ConfirmProps) {
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="anim-fade fixed inset-0 z-50 bg-black/30" />
        <RadixDialog.Content className="anim-sheet fixed left-1/2 top-1/2 z-50 w-[calc(100vw-32px)] max-w-sm -translate-x-1/2 -translate-y-1/2 glass rounded-[20px] p-6">
          <RadixDialog.Title className="text-base font-semibold">{title}</RadixDialog.Title>
          <RadixDialog.Description className="mt-2 text-sm text-muted">{description}</RadixDialog.Description>
          <div className="mt-6 flex justify-end gap-2">
            <RadixDialog.Close asChild>
              <Button variant="secondary">{t('toolbar.cancel')}</Button>
            </RadixDialog.Close>
            <Button
              variant={danger ? 'danger' : 'primary'}
              onClick={() => {
                onConfirm()
                onOpenChange(false)
              }}
            >
              {confirmLabel}
            </Button>
          </div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}

interface SheetProps {
  open: boolean
  onOpenChange(open: boolean): void
  title: string
  children: ReactNode
  className?: string
}

/** Bottom sheet for compact layouts. */
export function Sheet({ open, onOpenChange, title, children, className }: SheetProps) {
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="anim-fade fixed inset-0 z-40 bg-black/30" />
        <RadixDialog.Content
          aria-describedby={undefined}
          className={cn(
            'anim-sheet fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[86dvh] w-full max-w-xl flex-col glass rounded-t-[20px]',
            className,
          )}
        >
          <div className="flex items-center justify-between border-b border-line px-5 py-3">
            <RadixDialog.Title className="text-sm font-semibold">{title}</RadixDialog.Title>
            <RadixDialog.Close aria-label={t('common.close')} className="grid size-9 place-items-center rounded-full text-muted hover:bg-black/5 hover:text-ink">
              <X size={18} />
            </RadixDialog.Close>
          </div>
          <div className="thin-scroll overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">{children}</div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}
