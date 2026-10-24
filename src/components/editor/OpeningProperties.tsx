import { AlertCircle, Trash2, Wrench, X } from 'lucide-react'
import { ModelThumb } from '@/components/catalog/ModelThumb'
import { presetOf } from '@/data/openingCatalog'
import { Button } from '@/components/ui/Button'
import { NumberField } from '@/components/ui/NumberField'
import { OPENING_LIMITS, OPENING_RULES } from '@/data/limits'
import { openingLabel } from '@/data/openingCatalog'
import { scaleOf } from '@/domain/cabin/operations'
import { useViewerStore } from '@/store/viewerStore'
import { WALL_IDS, type Opening, type WallId } from '@/domain/cabin/types'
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

const select = 'h-9 w-full rounded-[10px] bg-field px-3 text-sm font-bold outline-none focus:bg-white focus:ring-2 focus:ring-primary'

export function OpeningProperties({ opening }: { opening: Opening }) {
  const { config, validation } = useEstimate()
  const { updateOpening, setOpeningWall, resetOpeningSize, removeOpening, fixOpenings, select: choose } = useProjectStore()
  const setCatalogOpen = useViewerStore((s) => s.setCatalogOpen)
  const scale = scaleOf(opening)
  const lim = OPENING_LIMITS[opening.kind]
  const L = wallLength(config, opening.wall)
  const maxWidth = Math.max(lim.widthM.min, Math.min(lim.widthM.max, L - 2 * OPENING_RULES.cornerMarginM))
  const range = offsetRange(config, opening.wall, opening.widthM)
  const issues = validation.openingIssues[opening.id] ?? []

  return (
    <section aria-label={t('prop.title')} className="mb-5 rounded-[14px] bg-white p-4 shadow-[0_0_0_0.5px_rgb(0_0_0/0.05)] ring-2 ring-primary/60">
      <div className="mb-2.5 flex items-center justify-between">
        <h3 className="font-display text-[11px] font-bold uppercase tracking-[0.08em] text-faint">{t('prop.title')}</h3>
        <button type="button" aria-label={t('op.deselect')} onClick={() => choose(null)} className="grid size-7 place-items-center rounded-full text-muted hover:bg-black/5"><X size={14} /></button>
      </div>
      {issues.length > 0 && (
        <div role="alert" className="mb-3 grid gap-1.5 rounded-[10px] bg-danger-soft px-3 py-2 text-xs text-danger ring-1 ring-danger/30">
          {issues.map((i, n) => (
            <p key={n} className="flex gap-1.5 leading-snug"><AlertCircle size={13} className="mt-[1px] shrink-0" aria-hidden />{issueMessage(i)}</p>
          ))}
          <Button size="sm" icon={<Wrench size={13} />} onClick={fixOpenings} className="mt-1 justify-self-start">{t('op.fix')}</Button>
        </div>
      )}
      {scale.distorted && (
        <div className="mb-3 rounded-[10px] bg-warn-soft px-3 py-2 text-xs leading-relaxed text-warn ring-1 ring-warn/30">
          <p>{t('cat.scaled', { w: Math.round(scale.w * 100), h: Math.round(scale.h * 100) })} {t('cat.scaledWarn')}</p>
          <button type="button" onClick={() => resetOpeningSize(opening.id)} className="mt-1 font-bold underline underline-offset-2">{t('cat.resetSize')}</button>
        </div>
      )}
      <div className="grid gap-3">
        <div className="flex items-center justify-between gap-3 rounded-[12px] bg-field p-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <ModelThumb preset={presetOf(opening.variant)} className="size-11 shrink-0 !bg-white" />
            <p className="min-w-0 truncate text-[13px] font-bold">{openingLabel(opening.variant)}</p>
          </div>
          <Button size="sm" onClick={() => setCatalogOpen(true)}>{t('cat.replace').split(' ')[0]}…</Button>
        </div>
        <label className="block text-[13px] font-bold">
          <span className="mb-1 block">{t('op.wall')}</span>
          <select value={opening.wall} onChange={(e) => setOpeningWall(opening.id, e.target.value as WallId)} className={select}>
            {WALL_IDS.map((w) => <option key={w} value={w}>{t(`wallName.${w}Long`)}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2.5">
          <Cm label={t('op.width')} value={opening.widthM} min={lim.widthM.min} max={maxWidth} onChange={(v) => updateOpening(opening.id, { widthM: v })} />
          <Cm label={t('op.height')} value={opening.heightM} min={lim.heightM.min} max={lim.heightM.max} onChange={(v) => updateOpening(opening.id, { heightM: v })} />
          {opening.kind === 'window' && (
            <Cm label={t('op.sill')} value={opening.sillHeightM} min={lim.sillHeightM.min} max={lim.sillHeightM.max} onChange={(v) => updateOpening(opening.id, { sillHeightM: v })} />
          )}
          {range ? (
            <Cm label={t('op.offset')} value={opening.offsetM} min={range.min} max={range.max} onChange={(v) => updateOpening(opening.id, { offsetM: v })} />
          ) : (
            <p className="col-span-2 text-xs text-danger">{t('val.opening-out-of-bounds', { wallLength: formatNumber(L, 2) })}</p>
          )}
        </div>
        <Button size="sm" icon={<Trash2 size={14} />} onClick={() => removeOpening(opening.id)} variant="ghost" className="justify-self-start text-danger">
          {t('op.remove')} <span className="text-[11px] text-muted">(Del)</span>
        </Button>
      </div>
    </section>
  )
}
