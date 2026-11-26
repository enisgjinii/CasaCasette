import { Copy, FolderOpen, Pencil, Plus, Save, Search, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog, Sheet } from '@/components/ui/Dialog'
import { Segmented } from '@/components/ui/Segmented'
import { ProductCard } from './ProductCard'
import { SITE_CATALOG, instantiateOfficialProduct } from '@/data/templates'
import { createDefaultConfig } from '@/data/defaults'
import { newId } from '@/lib/id'
import { useProjectStore } from '@/store/projectStore'
import { useProjectLibraryStore } from '@/store/projectLibraryStore'
import { t, type TranslationKey } from '@/lib/i18n'
import { ProjectThumb } from './ProjectThumb'

type HubTab = 'projects' | 'templates'

interface Props {
  open: boolean
  onOpenChange(open: boolean): void
  initialTab?: HubTab
  onMessage?(text: string): void
}

const ghostAction = 'flex h-8 items-center gap-1.5 rounded-[7px] px-2 text-[11.5px] font-bold text-muted transition-colors hover:bg-black/5 hover:text-ink'

export function ProjectHub({ open, onOpenChange, initialTab = 'projects', onMessage }: Props) {
  const config = useProjectStore((s) => s.config)
  const load = useProjectStore((s) => s.load)
  const reset = useProjectStore((s) => s.reset)
  const { projects, error, save, remove, rename, duplicate, refresh, dismissError } = useProjectLibraryStore()
  const [tab, setTab] = useState<HubTab>(initialTab)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [catalogSearch, setCatalogSearch] = useState('')
  const [catalogCategory, setCatalogCategory] = useState('all')

  useEffect(() => {
    if (open) {
      refresh()
      setTab(initialTab)
    }
  }, [open, initialTab, refresh])

  const openProject = (id: string) => {
    const p = projects.find((x) => x.id === id)
    if (!p) return
    load(structuredClone(p.config))
    onOpenChange(false)
    onMessage?.(t('proj.opened'))
  }

  const saveCurrent = () => {
    if (save(config)) onMessage?.(t('proj.savedToLibrary'))
    else onMessage?.(t('proj.storageError'))
  }

  const loadOfficialProduct = (id: string) => {
    load(instantiateOfficialProduct(id))
    onOpenChange(false)
    onMessage?.(t('tpl.loaded'))
  }

  const newProject = () => {
    const cfg = createDefaultConfig()
    cfg.id = newId('prj')
    load(cfg)
    onOpenChange(false)
    onMessage?.(t('proj.created'))
  }

  const filteredProducts = SITE_CATALOG.filter(
    (product) =>
      (catalogCategory === 'all' || product.category === catalogCategory) &&
      product.name.toLocaleLowerCase().includes(catalogSearch.trim().toLocaleLowerCase()),
  )

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange} title={t('hub.title')} className="max-w-3xl">
        <div className="px-5 pb-6 pt-5">
          <p className="eyebrow">{t('hub.kicker')}</p>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Segmented<HubTab>
              label={t('hub.title')}
              hideLabel
              size="sm"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'projects', label: t('hub.projects') },
                { value: 'templates', label: t('hub.templates') },
              ]}
            />
            <div className="flex-1" />
            <Button size="sm" variant="secondary" icon={<Plus size={14} />} onClick={newProject}>{t('proj.new')}</Button>
            <Button size="sm" variant="primary" icon={<Save size={14} />} onClick={saveCurrent}>{t('proj.saveCurrent')}</Button>
          </div>

          {error && (
            <p role="alert" className="mt-4 flex items-center justify-between gap-3 rounded-[10px] bg-danger-soft px-3 py-2 text-xs text-danger ring-1 ring-danger/20">
              <span>{t('proj.storageError')}</span>
              <button type="button" onClick={dismissError} className="font-bold underline">{t('common.close')}</button>
            </p>
          )}

          {tab === 'projects' ? (
            <section className="mt-5" aria-label={t('hub.projects')}>
              {projects.length === 0 ? (
                <div className="grid place-items-center rounded-[14px] border border-dashed border-line bg-paper px-6 py-12 text-center">
                  <FolderOpen size={24} className="mb-3 text-faint" aria-hidden />
                  <p className="max-w-xs text-sm leading-relaxed text-muted">{t('proj.empty')}</p>
                </div>
              ) : (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {projects.map((p) => (
                    <li key={p.id} className="rounded-[14px] border border-line bg-paper p-3 shadow-soft transition-shadow hover:shadow-float">
                      <button type="button" onClick={() => openProject(p.id)} className="flex w-full gap-3 text-left">
                        <ProjectThumb config={p.config} className="h-[78px] w-[106px] shrink-0 rounded-[9px]" />
                        <span className="min-w-0 flex-1 py-0.5">
                          <span className="block truncate font-display text-[13.5px] font-bold tracking-[-0.01em]">{p.name}</span>
                          <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.08em] text-muted">{p.config.dimensions.widthM} × {p.config.dimensions.depthM} m</span>
                          <span className="mt-2 block text-[10.5px] text-faint">{new Date(p.updatedAt).toLocaleString()}</span>
                        </span>
                      </button>
                      <div className="mt-2.5 flex items-center gap-0.5 border-t border-line pt-2">
                        {renaming === p.id ? (
                          <form
                            className="flex flex-1 gap-1"
                            onSubmit={(e) => {
                              e.preventDefault()
                              if (rename(p.id, renameValue)) setRenaming(null)
                              else onMessage?.(t('proj.storageError'))
                            }}
                          >
                            <input autoFocus value={renameValue} onChange={(e) => setRenameValue(e.target.value)} aria-label={t('proj.rename')} className="h-8 min-w-0 flex-1 rounded-[7px] bg-field px-2 text-xs outline-none focus:bg-paper focus:ring-2 focus:ring-secondary" />
                            <Button size="sm" variant="primary" type="submit">{t('common.save')}</Button>
                          </form>
                        ) : (
                          <button type="button" className={ghostAction} onClick={() => { setRenaming(p.id); setRenameValue(p.name) }}>
                            <Pencil size={12} aria-hidden /> {t('proj.rename')}
                          </button>
                        )}
                        <button type="button" className={ghostAction} onClick={() => { const c = duplicate(p.id); if (c) onMessage?.(t('proj.duplicated')); else onMessage?.(t('proj.storageError')) }}>
                          <Copy size={12} aria-hidden /> {t('proj.duplicate')}
                        </button>
                        <button type="button" className={`${ghostAction} ml-auto text-danger hover:bg-danger-soft hover:text-danger`} onClick={() => setConfirmDelete(p.id)}>
                          <Trash2 size={12} aria-hidden /> {t('proj.delete')}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : (
            <section className="mt-5" aria-label={t('hub.templates')}>
              <div className="mb-4 flex flex-wrap gap-2">
                <label className="relative min-w-48 flex-1">
                  <span className="sr-only">{t('tpl.search')}</span>
                  <Search size={14} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
                  <input value={catalogSearch} onChange={(e) => setCatalogSearch(e.target.value)} placeholder={t('tpl.search')} className="h-10 w-full rounded-[9px] bg-field pl-9 pr-3 text-sm ring-1 ring-inset ring-black/[0.035] outline-none placeholder:text-faint focus:bg-paper focus:ring-2 focus:ring-secondary" />
                </label>
                <select value={catalogCategory} onChange={(e) => setCatalogCategory(e.target.value)} aria-label={t('tpl.category')} className="h-10 rounded-[9px] bg-field px-3 text-sm font-semibold ring-1 ring-inset ring-black/[0.035] outline-none focus:ring-2 focus:ring-secondary">
                  {['all', 'cabin', 'garage', 'carport', 'kiosk', 'woodshed', 'accessory'].map((key) => <option key={key} value={key}>{t(`tpl.filter.${key}` as TranslationKey)}</option>)}
                </select>
              </div>
              <ul className="grid gap-4 sm:grid-cols-2">
                {filteredProducts.map((product) => (
                  <li key={product.id}>
                    <ProductCard product={product} onCustomize={() => loadOfficialProduct(product.id)} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="mt-5 flex justify-end border-t border-line pt-4">
            <Button size="sm" variant="secondary" onClick={() => { reset(); onOpenChange(false); onMessage?.(t('proj.created')) }}>{t('proj.resetDefault')}</Button>
          </div>
        </div>
      </Sheet>
      <ConfirmDialog
        open={confirmDelete !== null}
        onOpenChange={(v) => !v && setConfirmDelete(null)}
        title={t('proj.deleteTitle')}
        description={t('proj.deleteBody')}
        confirmLabel={t('proj.delete')}
        danger
        onConfirm={() => {
          if (confirmDelete && !remove(confirmDelete)) onMessage?.(t('proj.storageError'))
          setConfirmDelete(null)
        }}
      />
    </>
  )
}
