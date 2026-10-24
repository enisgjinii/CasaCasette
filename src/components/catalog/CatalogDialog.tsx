import * as Dialog from '@radix-ui/react-dialog'
import { ArrowLeft, LayoutGrid, List, Search, X } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { issueMessage } from '@/components/editor/OpeningProperties'
import { Button } from '@/components/ui/Button'
import { Segmented } from '@/components/ui/Segmented'
import { EMPTY_FILTER, filterCatalog, type CatalogFilter } from '@/data/catalogFilter'
import library from '@/data/modelLibrary.generated.json'
import { RATE_GROUPS, SELECTABLE_PRESETS, openingLabel, presetOf, type OpeningPreset } from '@/data/openingCatalog'
import { previewModel } from '@/domain/cabin/operations'
import { WALL_IDS, type WallId } from '@/domain/cabin/types'
import { wallLength } from '@/domain/geometry/walls'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/cn'
import { t } from '@/lib/i18n'
import { useProjectStore } from '@/store/projectStore'
import { useViewerStore } from '@/store/viewerStore'
import { ModelThumb } from './ModelThumb'

type View = 'grid' | 'list'
const dims = (p: OpeningPreset) => `${Math.round(p.widthM * 100)} × ${Math.round(p.heightM * 100)} cm`

/** Library depth in cm (model bounding box), for the spec list. */
function presetDepth(p: OpeningPreset): number {
  const id = p.model?.obj.split('/').pop()?.replace('.obj', '')
  return library.find((m) => m.id === id)?.depthCm ?? 14
}

function Card({ p, selected, view, onPick }: { p: OpeningPreset; selected: boolean; view: View; onPick(): void }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onPick}
      title={openingLabel(p.variant)}
      className={cn(
        'w-full text-left shadow-[0_0_0_1px_var(--color-line)] transition-shadow duration-150 hover:shadow-[0_0_0_1px_var(--color-input)]',
        view === 'grid' ? 'flex flex-col gap-2 rounded-[14px] bg-white p-2' : 'flex items-center gap-3 rounded-[12px] bg-white p-1.5 pr-3',
        selected && '!shadow-[0_0_0_2px_var(--color-primary)]',
      )}
    >
      <ModelThumb preset={p} className={view === 'grid' ? 'aspect-[4/5] w-full' : 'size-14 shrink-0'} />
      <span className="min-w-0">
        <span className="block truncate text-[13px] font-bold">{p.builtIn ? openingLabel(p.variant) : t(`grp.${p.group}`)}</span>
        <span className="tnum block truncate text-[12px] text-muted">{dims(p)}</span>
        <span className="block truncate text-[11px] text-faint">{p.code ?? t(`grp.${p.group}`)}</span>
      </span>
    </button>
  )
}

function Spec({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line pb-1.5 last:border-0">
      <dt className="text-muted">{label}</dt>
      <dd className="tnum text-right font-bold">{value}</dd>
    </div>
  )
}

function Detail({ p, onBack }: { p: OpeningPreset; onBack?: () => void }) {
  const config = useProjectStore((s) => s.config)
  const selection = useProjectStore((s) => s.selection)
  const { addOpeningAt, setOpeningVariant, select } = useProjectStore()
  const setCatalogOpen = useViewerStore((s) => s.setCatalogOpen)
  const setToast = useViewerStore((s) => s.setToast)
  const replaceTarget = selection?.kind === 'opening' ? config.openings.find((o) => o.id === selection.id) : undefined
  // Default target: the selected wall, else the first wall (in a sensible order for doors / windows) where the model fits.
  const [wall, setWall] = useState<WallId>(() => {
    if (selection?.kind === 'wall') return selection.wall
    if (replaceTarget) return replaceTarget.wall
    const order: WallId[] = p.kind === 'door' ? ['front', 'right', 'left', 'back'] : ['right', 'front', 'left', 'back']
    return order.find((w) => previewModel(config, p.variant, { wall: w }).ok) ?? order[0]!
  })
  const addFit = useMemo(() => previewModel(config, p.variant, { wall }), [config, p.variant, wall])
  const replaceFit = useMemo(() => (replaceTarget ? previewModel(config, p.variant, { replaceId: replaceTarget.id }) : null), [config, p.variant, replaceTarget])

  const add = () => {
    addOpeningAt(p.variant, wall, (wallLength(config, wall) - p.widthM) / 2)
    setCatalogOpen(false)
    setToast(t('cat.added'))
  }
  const replace = () => {
    if (!replaceTarget) return
    setOpeningVariant(replaceTarget.id, p.variant)
    select({ kind: 'opening', id: replaceTarget.id })
    setCatalogOpen(false)
    setToast(t('cat.replaced'))
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto p-4">
        {onBack && (
          <button type="button" onClick={onBack} className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-bold text-secondary">
            <ArrowLeft size={15} aria-hidden /> {t('cat.back')}
          </button>
        )}
        <ModelThumb preset={p} large className="aspect-[4/3] w-full" />
        {!p.thumb && <p className="mt-1 text-[11px] text-faint">{t('cat.previewMissing')}</p>}
        <h3 className="mt-4 text-lg font-bold leading-tight">{openingLabel(p.variant)}</h3>
        <p className="text-[13px] text-muted">{t(`grpTitle.${p.group}`)}</p>

        <dl className="mt-4 grid gap-2 text-[13px]">
          <Spec label={t('cat.sizeOuter')} value={`${Math.round(p.widthM * 100)} × ${Math.round(p.heightM * 100)} × ${Math.round(presetDepth(p))} cm`} />
          {p.nominal && <Spec label={t('cat.sizeNominal')} value={`${p.nominal.widthCm} × ${p.nominal.heightCm} cm`} />}
          <Spec label={t('cat.family')} value={`${t(`grp.${p.group}`)} · ${p.kind === 'door' ? t('cat.doors') : t('cat.windows')}`} />
          {p.glazings.length > 0 && <Spec label={t('cat.glazing')} value={p.glazings.map((g) => t(`glz.${g}` as Parameters<typeof t>[0])).join(', ')} />}
        </dl>

        <div className="mt-4 rounded-[12px] bg-field p-3 text-[13px]">
          <h4 className="mb-1.5 font-bold">{t('cat.compat')}</h4>
          {!replaceTarget && (
            <label className="mb-2 flex items-center justify-between gap-3">
              <span className="text-muted">{t('cat.target')}</span>
              <select value={wall} onChange={(e) => setWall(e.target.value as WallId)} className="h-8 rounded-[8px] bg-white px-2 font-bold">
                {WALL_IDS.map((w) => (
                  <option key={w} value={w}>{t(`wallName.${w}Long`)}</option>
                ))}
              </select>
            </label>
          )}
          {!replaceTarget &&
            (addFit.ok ? (
              <p className="text-secondary">{t('cat.fits', { wall: t(`wallName.${wall}`).toLowerCase() })}</p>
            ) : (
              <p className="text-danger">{addFit.issues.length ? issueMessage(addFit.issues[0]!) : t('cat.noSpace', { wall: t(`wallName.${wall}`).toLowerCase() })}</p>
            ))}
          {replaceTarget && replaceFit && (
            <>
              <p className="text-muted">{t('cat.replaceNote')}</p>
              {!replaceFit.ok && replaceFit.issues.map((i, n) => <p key={n} className="mt-1 text-danger">{issueMessage(i)}</p>)}
            </>
          )}
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-faint">{t('cat.provenance')}</p>
      </div>
      <div className="grid gap-2 border-t border-line bg-white p-4">
        {replaceTarget && (
          <Button variant="primary" onClick={replace}>
            {t('cat.replace')}
          </Button>
        )}
        <Button variant={replaceTarget ? 'secondary' : 'primary'} disabled={!addFit.ok} onClick={add}>
          {t('cat.add')}
        </Button>
      </div>
    </div>
  )
}

function Chip({ on, onClick, children }: { on: boolean; onClick(): void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn('h-8 shrink-0 rounded-full px-3 text-[13px] font-bold transition-colors', on ? 'bg-secondary text-white' : 'bg-field text-ink hover:bg-[#e6e6e6]')}
    >
      {children}
    </button>
  )
}

/** Full-screen (mobile) / large (desktop) visual catalogue of every selectable opening model. */
export function CatalogDialog() {
  const open = useViewerStore((s) => s.catalogOpen)
  const setOpen = useViewerStore((s) => s.setCatalogOpen)
  const wide = useMediaQuery('(min-width: 900px)')
  const [filter, setFilter] = useState<CatalogFilter>(EMPTY_FILTER)
  const [view, setView] = useState<View>('grid')
  const [pickedId, setPickedId] = useState<string | null>(null)
  const selection = useProjectStore((s) => s.selection)
  const config = useProjectStore((s) => s.config)

  const items = useMemo(() => filterCatalog(filter), [filter])
  // Open on the model currently selected in the project, so "replace" shows what is there.
  useEffect(() => {
    if (!open) return
    const o = selection?.kind === 'opening' ? config.openings.find((x) => x.id === selection.id) : undefined
    setPickedId(o && SELECTABLE_PRESETS.some((p) => p.variant === o.variant) ? o.variant : null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  const picked = pickedId ? presetOf(pickedId) : null
  const detailOnly = !wide && Boolean(picked)
  const set = (patch: Partial<CatalogFilter>) => setFilter((f) => ({ ...f, ...patch }))
  const filtered = filter.query !== '' || filter.kind !== 'all' || filter.group !== 'all'

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="anim-fade fixed inset-0 z-50 bg-black/35" />
        <Dialog.Content
          aria-describedby={undefined}
          className="anim-sheet fixed inset-0 z-50 flex flex-col overflow-hidden bg-canvas shadow-lift md:inset-6 md:rounded-[20px] xl:inset-x-[8vw] xl:inset-y-8"
        >
          <header className="flex items-center gap-3 border-b border-line bg-white px-4 py-3">
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-[17px] font-bold leading-tight">{t('cat.title')}</Dialog.Title>
              <p className="text-xs text-muted">{t('cat.count', { count: SELECTABLE_PRESETS.length })}</p>
            </div>
            <Dialog.Close aria-label={t('common.close')} className="grid size-9 place-items-center rounded-full text-muted hover:bg-black/5">
              <X size={18} />
            </Dialog.Close>
          </header>

          <div className={cn('grid min-h-0 flex-1', wide ? 'grid-cols-[1fr_360px]' : 'grid-cols-1')}>
            {!detailOnly && (
              <section className="flex min-h-0 flex-col" aria-label={t('cat.title')}>
                <div className="grid gap-2.5 border-b border-line bg-white px-4 py-3">
                  <div className="flex items-center gap-2">
                    <label className="relative block flex-1">
                      <span className="sr-only">{t('cat.search')}</span>
                      <Search size={15} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
                      <input
                        type="search"
                        value={filter.query}
                        onChange={(e) => set({ query: e.target.value })}
                        placeholder={t('cat.search')}
                        className="h-10 w-full rounded-[10px] bg-field pl-9 pr-3 text-sm outline-none placeholder:text-faint focus:bg-white focus:ring-2 focus:ring-primary"
                      />
                    </label>
                    <div className="hidden sm:block">
                      <Segmented<View>
                        label={t('cat.viewGrid')}
                        hideLabel
                        size="sm"
                        value={view}
                        onChange={setView}
                        options={[
                          { value: 'grid', label: <LayoutGrid size={15} aria-label={t('cat.viewGrid')} /> },
                          { value: 'list', label: <List size={15} aria-label={t('cat.viewList')} /> },
                        ]}
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none]">
                    {(
                      [
                        ['all', t('cat.all')],
                        ['door', t('cat.doors')],
                        ['window', t('cat.windows')],
                      ] as const
                    ).map(([k, label]) => (
                      <Chip key={k} on={filter.kind === k} onClick={() => set({ kind: k, group: 'all' })}>
                        {label}
                      </Chip>
                    ))}
                    <span className="mx-1 h-5 w-px shrink-0 bg-line" />
                    {RATE_GROUPS.filter((g) => filter.kind === 'all' || g.startsWith(filter.kind)).map((g) => (
                      <Chip key={g} on={filter.group === g} onClick={() => set({ group: filter.group === g ? 'all' : g })}>
                        {t(`grpTitle.${g}`)}
                      </Chip>
                    ))}
                  </div>
                </div>
                <div className="thin-scroll min-h-0 flex-1 overflow-y-auto p-4" aria-live="polite">
                  <p className="mb-3 text-xs text-muted">{t('cat.results', { count: items.length })}</p>
                  {items.length === 0 ? (
                    <div className="grid place-items-center gap-3 py-16 text-center">
                      <p className="text-sm text-muted">{t('cat.empty')}</p>
                      {filtered && (
                        <Button size="sm" onClick={() => setFilter(EMPTY_FILTER)}>
                          {t('cat.reset')}
                        </Button>
                      )}
                    </div>
                  ) : (
                    <ul className={view === 'grid' ? 'grid grid-cols-[repeat(auto-fill,minmax(136px,1fr))] gap-3' : 'grid gap-2'}>
                      {items.map((p) => (
                        <li key={p.variant}>
                          <Card p={p} view={view} selected={pickedId === p.variant} onPick={() => setPickedId(p.variant)} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            )}
            {(wide || detailOnly) && (
              <aside aria-label={picked ? openingLabel(picked.variant) : undefined} className={cn('min-h-0 bg-white', wide && 'border-l border-line')}>
                {picked ? (
                  <Detail p={picked} key={picked.variant} onBack={wide ? undefined : () => setPickedId(null)} />
                ) : (
                  <p className="grid h-full place-items-center p-8 text-center text-sm text-muted">{t('cat.pick')}</p>
                )}
              </aside>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
