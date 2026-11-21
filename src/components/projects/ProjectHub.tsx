import { Copy, FolderOpen, Pencil, Plus, Save, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog, Sheet } from '@/components/ui/Dialog'
import { Segmented } from '@/components/ui/Segmented'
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

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange} title={t('hub.title')} className="max-w-3xl">
        <div className="px-5 pb-6 pt-4">
          <div className="flex flex-wrap items-center gap-3">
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
            <Button size="sm" variant="secondary" icon={<Plus size={15} />} onClick={newProject}>{t('proj.new')}</Button>
            <Button size="sm" variant="primary" icon={<Save size={15} />} onClick={saveCurrent}>{t('proj.saveCurrent')}</Button>
          </div>

          {error && (
            <p role="alert" className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-danger-soft px-3 py-2 text-xs text-danger">
              <span>{t('proj.storageError')}</span>
              <button type="button" onClick={dismissError} className="font-bold underline">{t('common.close')}</button>
            </p>
          )}

          {tab === 'projects' ? (
            <section className="mt-5" aria-label={t('hub.projects')}>
              {projects.length === 0 ? (
                <div className="rounded-2xl bg-white p-8 text-center text-sm text-muted">
                  <FolderOpen size={22} className="mx-auto mb-2 text-faint" aria-hidden />
                  {t('proj.empty')}
                </div>
              ) : (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {projects.map((p) => (
                    <li key={p.id} className="rounded-2xl bg-white p-3 shadow-[0_0_0_0.5px_rgb(0_0_0/0.06)]">
                      <button type="button" onClick={() => openProject(p.id)} className="flex w-full gap-3 text-left">
                        <ProjectThumb config={p.config} className="h-[74px] w-[100px] shrink-0 rounded-xl" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold">{p.name}</span>
                          <span className="mt-0.5 block text-xs text-muted">{p.config.dimensions.widthM} × {p.config.dimensions.depthM} m</span>
                          <span className="mt-0.5 block text-[11px] text-faint">{new Date(p.updatedAt).toLocaleString()}</span>
                        </span>
                      </button>
                      <div className="mt-3 flex items-center gap-1 border-t border-line pt-2">
                        {renaming === p.id ? (
                          <form
                            className="flex flex-1 gap-1"
                            onSubmit={(e) => {
                              e.preventDefault()
                              if (rename(p.id, renameValue)) setRenaming(null)
                              else onMessage?.(t('proj.storageError'))
                            }}
                          >
                            <input autoFocus value={renameValue} onChange={(e) => setRenameValue(e.target.value)} aria-label={t('proj.rename')} className="h-8 min-w-0 flex-1 rounded-lg bg-field px-2 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-primary" />
                            <Button size="sm" variant="primary" type="submit">{t('common.save')}</Button>
                          </form>
                        ) : (
                          <button type="button" className="flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-bold text-muted hover:bg-black/5" onClick={() => { setRenaming(p.id); setRenameValue(p.name) }}>
                            <Pencil size={13} aria-hidden /> {t('proj.rename')}
                          </button>
                        )}
                        <button type="button" className="flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-bold text-muted hover:bg-black/5" onClick={() => { const c = duplicate(p.id); if (c) onMessage?.(t('proj.duplicated')); else onMessage?.(t('proj.storageError')) }}>
                          <Copy size={13} aria-hidden /> {t('proj.duplicate')}
                        </button>
                        <button type="button" className="ml-auto flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-bold text-danger hover:bg-danger-soft" onClick={() => setConfirmDelete(p.id)}>
                          <Trash2 size={13} aria-hidden /> {t('proj.delete')}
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
                <input value={catalogSearch} onChange={(e) => setCatalogSearch(e.target.value)} placeholder={t('tpl.search')} aria-label={t('tpl.search')} className="h-10 min-w-48 flex-1 rounded-xl bg-field px-3 text-sm" />
                <select value={catalogCategory} onChange={(e) => setCatalogCategory(e.target.value)} aria-label={t('tpl.category')} className="h-10 rounded-xl bg-field px-3 text-sm">
                  {['all','cabin','garage','carport','kiosk','woodshed','accessory'].map((key) => <option key={key} value={key}>{t(`tpl.filter.${key}` as TranslationKey)}</option>)}
                </select>
              </div>
              <ul className="grid gap-4 sm:grid-cols-2">
                {SITE_CATALOG.filter((product) => (catalogCategory === 'all' || product.category === catalogCategory) && product.name.toLocaleLowerCase().includes(catalogSearch.trim().toLocaleLowerCase())).map((product) => {
                  const cfg = instantiateOfficialProduct(product.id)
                  return (
                    <li key={product.id}>
                      <article className="overflow-hidden rounded-2xl bg-white shadow-[0_0_0_0.5px_rgb(0_0_0/0.08)]">
                        <img src={product.image} alt={product.name} loading="lazy" className="h-40 w-full bg-field object-cover" onError={(e) => { e.currentTarget.style.display = 'none' }} />
                        <div className="p-3">
                          <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted">{t(`tpl.filter.${product.category}` as TranslationKey)}</span>
                          <h3 className="text-sm font-bold">{product.name}</h3>
                          <p className="mt-1 text-xs leading-snug text-muted">{product.category === 'accessory' || product.category === 'woodshed' || product.category === 'kiosk' || product.category === 'carport' ? t('tpl.categoryApprox') : product.id.includes('siena-12x7') ? t('tpl.sienaLimit') : t('tpl.modelApprox')}</p>
                          {product.widthM !== null && product.depthM !== null && <p className="mt-2 text-[11px] text-faint">{t('tpl.officialSize')}: {product.widthM} × {product.depthM} m{product.wallThicknessSourceMm ? ` · ${product.wallThicknessSourceMm} mm` : ''}</p>}
                          <p className="mt-1 text-[11px] text-faint">{t('tpl.loadedSize')}: {cfg.dimensions.widthM} × {cfg.dimensions.depthM} m · {cfg.wallThicknessMm} mm</p>
                          <div className="mt-3 flex items-center justify-between gap-2">
                            <a href={product.sourceUrl} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="text-[11px] font-semibold text-muted underline">{t('tpl.source')}</a>
                            <Button size="sm" variant="primary" onClick={() => loadOfficialProduct(product.id)}>{t('tpl.customize')}</Button>
                          </div>
                        </div>
                      </article>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          <div className="mt-5 flex justify-end">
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
