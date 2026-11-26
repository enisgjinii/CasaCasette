import { useEffect, useState } from 'react'
import { cn } from '@/lib/cn'
import { EMPTY_CONTACT, contactErrors, loadContact, saveContact, type Contact } from '@/lib/contact'
import { t } from '@/lib/i18n'

const input = 'h-10 w-full rounded-[9px] bg-field px-3 text-sm ring-1 ring-inset ring-black/[0.035] outline-none transition-shadow placeholder:text-faint focus:bg-paper focus:ring-2 focus:ring-secondary aria-[invalid=true]:bg-danger-soft aria-[invalid=true]:ring-1 aria-[invalid=true]:ring-danger'

/** Optional contact details for the printed quotation. Demo-local only: nothing is submitted anywhere. */
export function ContactForm({ onChange }: { onChange(c: Contact): void }) {
  const [c, setC] = useState<Contact>(EMPTY_CONTACT)
  useEffect(() => {
    const saved = loadContact()
    setC(saved)
    onChange(saved)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const errors = contactErrors(c)
  const set = (patch: Partial<Contact>) => {
    const next = { ...c, ...patch }
    setC(next)
    saveContact(next)
    onChange(Object.keys(contactErrors(next)).length ? c : next)
  }
  const field = (key: keyof Contact, label: string, type = 'text') => (
    <label className="block text-[13px] font-bold">
      <span className="mb-1 block">{label}</span>
      <input type={type} value={c[key]} aria-invalid={errors[key] ? true : undefined} onChange={(e) => set({ [key]: e.target.value })} className={input} autoComplete="off" />
      {errors[key] && <span role="alert" className="mt-1 block text-xs font-normal text-danger">{t(`contact.err.${key}` as Parameters<typeof t>[0])}</span>}
    </label>
  )
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {field('name', t('contact.name'))}
      {field('email', t('contact.email'), 'email')}
      {field('phone', t('contact.phone'), 'tel')}
      <label className={cn('block text-[13px] font-bold sm:col-span-2')}>
        <span className="mb-1 block">{t('contact.notes')}</span>
        <textarea value={c.notes} rows={3} aria-invalid={errors.notes ? true : undefined} onChange={(e) => set({ notes: e.target.value })} className={cn(input, 'h-auto py-2')} />
        {errors.notes && <span role="alert" className="mt-1 block text-xs font-normal text-danger">{t('contact.err.notes')}</span>}
      </label>
      <p className="text-xs leading-relaxed text-muted sm:col-span-2">{t('contact.local')}</p>
    </div>
  )
}
