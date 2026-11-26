import { DoorClosed, LayoutGrid, TriangleAlert } from 'lucide-react'
import { ModelThumb } from '@/components/catalog/ModelThumb'
import { Button } from '@/components/ui/Button'
import { SELECTABLE_PRESETS, openingLabel, presetOf } from '@/data/openingCatalog'
import type { OpeningVariant } from '@/domain/cabin/types'
import { useEstimate } from '@/hooks/useEstimate'
import { cn } from '@/lib/cn'
import { formatNumber } from '@/lib/format'
import { t } from '@/lib/i18n'
import { useProjectStore } from '@/store/projectStore'
import { useViewerStore } from '@/store/viewerStore'
import { OpeningProperties } from './OpeningProperties'
import { VARIANT_DRAG_TYPE } from './PlanView'
import { Group } from './inspectorParts'

const QUICK: OpeningVariant[] = ['door-single', 'naujas-3', 'door-garage']

function QuickCard({ variant }: { variant: OpeningVariant }) {
  const addOpening = useProjectStore((s) => s.addOpening)
  const p = presetOf(variant)
  return (
    <button
      type="button"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(VARIANT_DRAG_TYPE, variant)
        e.dataTransfer.effectAllowed = 'copy'
      }}
      onClick={() => addOpening(variant)}
      title={`${openingLabel(variant)} — ${t('items.hint')}`}
      className="flex flex-col items-center gap-1 rounded-[9px] border border-line bg-field/60 p-1.5 text-center text-[11.5px] font-bold leading-tight transition-colors hover:border-secondary/40 hover:bg-paper active:scale-[0.98]"
    >
      <ModelThumb preset={p} className="aspect-[4/5] w-full !bg-paper" />
      <span className="max-w-full truncate">{p.builtIn ? openingLabel(variant) : t(`grp.${p.group}`)}</span>
      <span className="tnum font-mono text-[10px] font-normal text-muted">{Math.round(p.widthM * 100)} × {Math.round(p.heightM * 100)}</span>
    </button>
  )
}

export function ElementsTab() {
  const { config, validation } = useEstimate()
  const selection = useProjectStore((s) => s.selection)
  const notice = useProjectStore((s) => s.notice)
  const select = useProjectStore((s) => s.select)
  const setCatalogOpen = useViewerStore((s) => s.setCatalogOpen)
  const opening = selection?.kind === 'opening' ? config.openings.find((o) => o.id === selection.id) : undefined
  const wall = selection?.kind === 'wall' ? selection.wall : null

  return (
    <>
      {opening && <OpeningProperties opening={opening} />}
      {wall && !opening && (
        <Group title={t('prop.title')}>
          <div className="py-3 text-sm">
            <p className="font-bold">{t('prop.wall')}: {t(`wallName.${wall}Long`)}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">{t('prop.wallHint')}</p>
          </div>
        </Group>
      )}
      {notice && <p role="status" className="mb-3.5 rounded-[9px] bg-warn-soft px-3 py-2.5 text-xs leading-relaxed text-warn ring-1 ring-warn/25">{t(notice.key)}</p>}

      <Group title={t('group.catalog')}>
        <div className="py-3">
          <Button variant="primary" className="w-full" onClick={() => setCatalogOpen(true)}>
            {t('cat.open')} · {SELECTABLE_PRESETS.length}
          </Button>
          <p className="mb-2 mt-4 font-mono text-[9px] font-bold uppercase tracking-[0.13em] text-muted">{t('cat.quick')}</p>
          <div className="grid grid-cols-3 gap-2">
            {QUICK.map((v) => (
              <QuickCard key={v} variant={v} />
            ))}
          </div>
          <p className="mt-2 text-[11px] leading-snug text-faint">{t('items.hint')}</p>
        </div>
      </Group>

      <Group title={t('group.placed')}>
        {config.openings.length === 0 ? (
          <p className="py-3 text-xs text-muted">{t('elem.none')}</p>
        ) : (
          <ul aria-label={t('group.placed')}>
            {config.openings.map((o) => {
              const on = opening?.id === o.id
              const bad = Boolean(validation.openingIssues[o.id])
              return (
                <li key={o.id} className="border-t border-line first:border-t-0">
                  <button type="button" aria-pressed={on} onClick={() => select(on ? null : { kind: 'opening', id: o.id })} className={cn('flex min-h-12 w-full items-center gap-3 py-2 text-left', on && 'font-bold')}>
                    <ModelThumb preset={presetOf(o.variant)} className="size-9 shrink-0 !rounded-[8px]" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{openingLabel(o.variant)}</span>
                      <span className="tnum block truncate text-xs font-normal text-muted">{t(`wallName.${o.wall}`)} · {formatNumber(o.widthM * 100, 0)} × {formatNumber(o.heightM * 100, 0)} cm</span>
                    </span>
                    {bad ? <TriangleAlert size={16} className="shrink-0 text-danger" aria-label={t('op.invalid')} /> : o.kind === 'door' ? <DoorClosed size={15} className="shrink-0 text-faint" aria-hidden /> : <LayoutGrid size={15} className="shrink-0 text-faint" aria-hidden />}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </Group>
    </>
  )
}
