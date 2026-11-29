import { wallsOf } from '@/domain/footprint/segments'
import { AlertCircle, Trash2, Wrench, X } from 'lucide-react'
import { ModelThumb } from '@/components/catalog/ModelThumb'
import { presetOf } from '@/data/openingCatalog'
import { Button } from '@/components/ui/Button'
import { NumberField } from '@/components/ui/NumberField'
import { SliderRow } from '@/components/ui/SliderRow'
import { PositionButtons } from './PositionButtons'
import { OPENING_LIMITS, OPENING_RULES } from '@/data/limits'
import { openingLabel } from '@/data/openingCatalog'
import { scaleOf } from '@/domain/cabin/operations'
import { useViewerStore } from '@/store/viewerStore'
import { type Opening, type WallId } from '@/domain/cabin/types'
import { offsetRange } from '@/domain/geometry/openings'
import { wallLength } from '@/domain/geometry/walls'
import type { Issue } from '@/domain/validation/validate'
import { useEstimate } from '@/hooks/useEstimate'
import { formatNumber } from '@/lib/format'
import { t, type TranslationKey } from '@/lib/i18n'
import { useProjectStore } from '@/store/projectStore'

export function issueMessage(issue: Issue): string {
  const params = Object.fromEntries(Object.entries(issue.params ?? {}).map(([k, v]) => [k, typeof v === 'number' ? formatNumber(v, 2) : v]))
  return t(`val.${issue.code}` as TranslationKey, params)
}

const cm = (m: number) => Math.round(m * 10000) / 100

function Cm({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange(m: number): void }) {
  return <NumberField label={label} unit="cm" decimals={1} step={5} value={cm(value)} min={cm(min)} max={cm(max)} onCommit={(v) => onChange(v / 100)} />
}

const select = 'h-9 w-full rounded-[8px] bg-field px-2.5 text-[13px] font-bold ring-1 ring-inset ring-black/[0.035] outline-none focus:bg-paper focus:ring-2 focus:ring-secondary'

export function OpeningProperties({ opening }: { opening: Opening }) {
  const { config, validation } = useEstimate()
  const { moveOpening, updateOpening, setOpeningWall, resetOpeningSize, removeOpening, fixOpenings, select: choose } = useProjectStore()
  const setCatalogOpen = useViewerStore((s) => s.setCatalogOpen)
  const scale = scaleOf(opening)
  const lim = OPENING_LIMITS[opening.kind]
  const L = wallLength(config, opening.wall)
  const maxWidth = Math.max(lim.widthM.min, Math.min(lim.widthM.max, L - 2 * OPENING_RULES.cornerMarginM))
  const range = offsetRange(config, opening.wall, opening.widthM)
  const issues = validation.openingIssues[opening.id] ?? []

  return (
    <section aria-label={t('prop.title')} className="anim-fade mb-3.5 overflow-hidden rounded-[14px] border border-line bg-paper">
      <div className="flex items-center justify-between gap-3 border-b border-line/80 bg-wash/50 px-3.5 py-2">
        <h3 className="font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-muted">{t('prop.title')}</h3>
        <button type="button" aria-label={t('op.deselect')} onClick={() => choose(null)} className="grid size-6 place-items-center rounded-[6px] text-muted transition-colors hover:bg-black/5 hover:text-ink"><X size={13} /></button>
      </div>
      <div className="p-3.5">
        {issues.length > 0 && (
          <div role="alert" className="mb-3 grid gap-1.5 rounded-[9px] bg-danger-soft px-3 py-2 text-xs text-danger ring-1 ring-danger/25">
            {issues.map((i, n) => (
              <p key={n} className="flex gap-1.5 leading-snug"><AlertCircle size={13} className="mt-[1px] shrink-0" aria-hidden />{issueMessage(i)}</p>
            ))}
            <Button size="sm" icon={<Wrench size={13} />} onClick={fixOpenings} className="mt-1 justify-self-start">{t('op.fix')}</Button>
          </div>
        )}
        {scale.distorted && (
          <div className="mb-3 rounded-[9px] bg-warn-soft px-3 py-2 text-xs leading-relaxed text-warn ring-1 ring-warn/25">
            <p>{t('cat.scaled', { w: Math.round(scale.w * 100), h: Math.round(scale.h * 100) })} {t('cat.scaledWarn')}</p>
            <button type="button" onClick={() => resetOpeningSize(opening.id)} className="mt-1 font-bold underline underline-offset-2">{t('cat.resetSize')}</button>
          </div>
        )}
        <div className="grid gap-3">
          <div className="flex items-center justify-between gap-3 rounded-[10px] bg-field/70 p-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <ModelThumb preset={presetOf(opening.variant)} className="size-10 shrink-0 !bg-paper" />
              <p className="min-w-0 truncate text-[12.5px] font-bold">{openingLabel(opening.variant)}</p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => setCatalogOpen(true)}>{t('cat.replace').split(' ')[0]}…</Button>
          </div>
          <label className="block text-[12.5px] font-bold">
            <span className="mb-1 block">{t('op.wall')}</span>
            <select value={opening.wall} onChange={(e) => setOpeningWall(opening.id, e.target.value as WallId)} className={select}>
              {wallsOf(config).map((w) => <option key={w} value={w}>{t(`wallName.${w}Long`)}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <Cm label={t('op.width')} value={opening.widthM} min={lim.widthM.min} max={maxWidth} onChange={(v) => updateOpening(opening.id, { widthM: v })} />
            <Cm label={t('op.height')} value={opening.heightM} min={lim.heightM.min} max={lim.heightM.max} onChange={(v) => updateOpening(opening.id, { heightM: v })} />
            {opening.kind === 'window' && (
              <Cm label={t('op.sill')} value={opening.sillHeightM} min={lim.sillHeightM.min} max={lim.sillHeightM.max} onChange={(v) => updateOpening(opening.id, { sillHeightM: v })} />
            )}
            {range ? (
              <div className="col-span-2">
                <SliderRow label={t('op.offset')} unit="cm" decimals={0} step={1} min={Math.ceil(cm(range.min))} max={Math.floor(cm(range.max))} value={cm(opening.offsetM)} onChange={(v) => moveOpening(opening.id, v / 100)} />
                <div className="flex justify-center"><PositionButtons opening={opening} /></div>
              </div>
            ) : (
              <p className="col-span-2 text-xs text-danger">{t('val.opening-out-of-bounds', { wallLength: formatNumber(L, 2) })}</p>
            )}
          </div>
          <Button size="sm" icon={<Trash2 size={14} />} onClick={() => removeOpening(opening.id)} variant="ghost" className="justify-self-start text-danger">
            {t('op.remove')} <span className="font-mono text-[10px] font-normal text-faint">(Del)</span>
          </Button>
        </div>
      </div>
    </section>
  )
}
