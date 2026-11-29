import { wallsOf } from '@/domain/footprint/segments'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowLeft, Search, X } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { issueMessage } from '@/components/editor/OpeningProperties'
import { Button } from '@/components/ui/Button'
import { EMPTY_FILTER, filterCatalog, type CatalogFilter } from '@/data/catalogFilter'
import library from '@/data/modelLibrary.generated.json'
import { RATE_GROUPS, SELECTABLE_PRESETS, openingLabel, presetOf, type OpeningPreset } from '@/data/openingCatalog'
import { previewModel } from '@/domain/cabin/operations'
import { type WallId } from '@/domain/cabin/types'
import { wallLength } from '@/domain/geometry/walls'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/cn'
import { t } from '@/lib/i18n'
import { useProjectStore } from '@/store/projectStore'
import { useViewerStore } from '@/store/viewerStore'
import { ModelThumb } from './ModelThumb'

const dims = (p: OpeningPreset) => `${Math.round(p.widthM * 100)} × ${Math.round(p.heightM * 100)} cm`

/** Library depth in cm (model bounding box), for the spec list. */
function presetDepth(p: OpeningPreset): number {
  const id = p.model?.obj.split('/').pop()?.replace('.obj', '')
  return library.find((m) => m.id === id)?.depthCm ?? 14
}

function Card({ p, selected, onPick }: { p: OpeningPreset; selected: boolean; onPick(): void }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onPick}
      title={openingLabel(p.variant)}
      className={cn(
        'flex w-full flex-col gap-2 rounded-xl p-1.5 text-left transition-colors',
        selected ? 'bg-primary-soft ring-2 ring-secondary' : 'hover:bg-wash',
      )}
    >
      <ModelThumb preset={p} className="aspect-square w-full" />
      <span className="min-w-0 px-1 pb-0.5">
        <span className="block truncate text-[13px] font-bold">{p.builtIn ? openingLabel(p.variant) : t(`grp.${p.group}`)}</span>
        <span className="tnum block truncate text-[12px] text-muted">{dims(p)}</span>
      </span>
    </button>
  )
}

/** Items shown per section before "Show all". */
const SECTION_PREVIEW = 6

function Spec({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line/70 pb-1.5 last:border-0">
      <dt className="text-muted">{label}</dt>
      <dd className="tnum text-right font-mono text-[11.5px] font-bold">{value}</dd>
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
          <button type="button" onClick={onBack} className="mb-3 inline-flex items-center gap-1.5 rounded-[7px] px-1 py-0.5 text-[12.5px] font-bold text-secondary hover:bg-primary-soft">
            <ArrowLeft size={15} aria-hidden /> {t('cat.back')}
          </button>
        )}
        <div className="rounded-[12px] border border-line bg-wash/50 p-2">
          <ModelThumb preset={p} large className="aspect-[4/3] w-full !bg-paper" />
        </div>
        {!p.thumb && <p className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.08em] text-faint">{t('cat.previewMissing')}</p>}
        <h3 className="mt-4 font-display text-[19px] font-bold leading-tight tracking-[-0.03em]">{openingLabel(p.variant)}</h3>
        <p className="mt-0.5 text-[12.5px] text-muted">{t(`grpTitle.${p.group}`)}</p>

        <dl className="mt-4 grid gap-2 text-[12.5px]">
          <Spec label={t('cat.sizeOuter')} value={`${Math.round(p.widthM * 100)} × ${Math.round(p.heightM * 100)} × ${Math.round(presetDepth(p))} cm`} />
          {p.nominal && <Spec label={t('cat.sizeNominal')} value={`${p.nominal.widthCm} × ${p.nominal.heightCm} cm`} />}
          <Spec label={t('cat.family')} value={`${t(`grp.${p.group}`)} · ${p.kind === 'door' ? t('cat.doors') : t('cat.windows')}`} />
          {p.glazings.length > 0 && <Spec label={t('cat.glazing')} value={p.glazings.map((g) => t(`glz.${g}` as Parameters<typeof t>[0])).join(', ')} />}
        </dl>

        <div className="mt-4 rounded-[10px] border border-line bg-wash/60 p-3 text-[12.5px]">
          <h4 className="mb-2 font-mono text-[9px] font-bold uppercase tracking-[0.13em] text-muted">{t('cat.compat')}</h4>
          {!replaceTarget && (
            <label className="mb-2.5 flex items-center justify-between gap-3">
              <span className="text-muted">{t('cat.target')}</span>
              <select value={wall} onChange={(e) => setWall(e.target.value as WallId)} className="h-8 rounded-[7px] border border-line bg-paper px-2 font-bold outline-none focus:ring-2 focus:ring-secondary">
                {wallsOf(config).map((w) => (
                  <option key={w} value={w}>{t(`wallName.${w}Long`)}</option>
                ))}
              </select>
            </label>
          )}
          {!replaceTarget &&
            (addFit.ok ? (
              <p className="flex items-center gap-1.5 font-medium text-secondary"><span aria-hidden className="size-1.5 rounded-full bg-primary" />{t('cat.fits', { wall: t(`wallName.${wall}`).toLowerCase() })}</p>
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
        <p className="mt-3 text-[10.5px] leading-relaxed text-faint">{t('cat.provenance')}</p>
      </div>
      <div className="grid gap-2 border-t border-line bg-paper p-4">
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
      className={cn(
        'h-8 shrink-0 rounded-full px-3.5 text-[12.5px] font-bold transition-colors',
        on ? 'bg-forest text-paper' : 'bg-wash text-muted hover:text-ink',
      )}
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
  const [expanded, setExpanded] = useState(false)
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
  const set = (patch: Partial<CatalogFilter>) => { setExpanded(false); setFilter((f) => ({ ...f, ...patch })) }
  // Browsing shows a few models per family; searching or choosing a family shows every match.
  const browsing = filter.query === '' && filter.group === 'all' && !expanded
  const sections = RATE_GROUPS.map((group) => ({ group, models: items.filter((p) => p.group === group) })).filter((section) => section.models.length > 0)
  const filtered = filter.query !== '' || filter.kind !== 'all' || filter.group !== 'all'

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="anim-fade fixed inset-0 z-50 bg-deep/40 backdrop-blur-[2px]" />
        <Dialog.Content
          aria-describedby={undefined}
          className={cn(
            'anim-sheet fixed inset-0 z-50 flex flex-col overflow-hidden bg-paper shadow-lift md:inset-x-0 md:inset-y-8 md:mx-auto md:w-[min(calc(100vw-3rem),64rem)] md:rounded-[20px]',
          )}
        >
          <header className="grid gap-3 px-5 pb-3 pt-4">
            <div className="flex items-center gap-3">
              <Dialog.Title className="font-display text-[17px] font-bold">{t('cat.title')}</Dialog.Title>
              <label className="relative ml-auto block w-full max-w-[18rem]">
                <span className="sr-only">{t('cat.search')}</span>
                <Search size={15} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
                <input
                  type="search"
                  value={filter.query}
                  onChange={(e) => set({ query: e.target.value })}
                  placeholder={t('cat.search')}
                  className="h-9 w-full rounded-full bg-field pl-9 pr-3 text-[13px] outline-none placeholder:text-faint focus:bg-paper focus:ring-2 focus:ring-secondary"
                />
              </label>
              <Dialog.Close aria-label={t('common.close')} className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-wash hover:text-ink">
                <X size={17} />
              </Dialog.Close>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {([['all', t('cat.all')], ['door', t('cat.doors')], ['window', t('cat.windows')]] as const).map(([k, label]) => (
                <Chip key={k} on={filter.kind === k && filter.group === 'all'} onClick={() => set({ kind: k, group: 'all' })}>
                  {label}
                </Chip>
              ))}
              {/* Families appear once doors or windows are chosen, instead of all at once. */}
              {filter.kind !== 'all' && <span className="mx-1 h-4 w-px shrink-0 bg-line" />}
              {filter.kind !== 'all' && RATE_GROUPS.filter((g) => g.startsWith(filter.kind)).map((g) => (
                <Chip key={g} on={filter.group === g} onClick={() => set({ group: filter.group === g ? 'all' : g })}>
                  {t(`grpTitle.${g}`)}
                </Chip>
              ))}
            </div>
          </header>

          <div className={cn('grid min-h-0 flex-1 border-t border-line', wide && picked ? 'grid-cols-[1fr_320px]' : 'grid-cols-1')}>
            {!detailOnly && (
              <section className="thin-scroll min-h-0 overflow-y-auto px-5 pb-6" aria-label={t('cat.title')} aria-live="polite">
                {items.length === 0 ? (
                  <div className="grid place-items-center gap-3 py-16 text-center">
                    <p className="text-sm text-muted">{t('cat.empty')}</p>
                    {filtered && (
                      <Button size="sm" onClick={() => { setExpanded(false); setFilter(EMPTY_FILTER) }}>
                        {t('cat.reset')}
                      </Button>
                    )}
                  </div>
                ) : (
                  sections.map(({ group, models }) => (
                    <div key={group} className="pt-4">
                      <div className="mb-1 flex items-baseline justify-between gap-3">
                        <h3 className="text-[13.5px] font-bold">
                          {t(`grpTitle.${group}`)} <span className="font-normal text-faint">{models.length}</span>
                        </h3>
                        {browsing && models.length > SECTION_PREVIEW && (
                          <button type="button" onClick={() => set({ kind: group.startsWith('door') ? 'door' : 'window', group })} className="rounded-full px-2 py-1 text-[12.5px] font-bold text-secondary hover:bg-primary-soft">
                            {t('cat.showAll', { count: models.length })}
                          </button>
                        )}
                      </div>
                      <ul className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2">
                        {(browsing ? models.slice(0, SECTION_PREVIEW) : models).map((p) => (
                          <li key={p.variant}>
                            <Card p={p} selected={pickedId === p.variant} onPick={() => setPickedId(p.variant)} />
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))
                )}
              </section>
            )}
            {picked && (wide || detailOnly) && (
              <aside aria-label={openingLabel(picked.variant)} className={cn('min-h-0', wide && 'border-l border-line')}>
                <Detail p={picked} key={picked.variant} onBack={wide ? undefined : () => setPickedId(null)} />
              </aside>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
