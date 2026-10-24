import { Plus, Trash2 } from 'lucide-react'
import { SliderRow } from '@/components/ui/SliderRow'
import { Segmented } from '@/components/ui/Segmented'
import { EXTENSION_LIMITS } from '@/data/limits'
import { EXTENSION_TYPES, type ExtensionConfig } from '@/domain/cabin/types'
import type { WallId } from '@/domain/cabin/types'
import { useEstimate } from '@/hooks/useEstimate'
import { t, type TranslationKey } from '@/lib/i18n'
import { useProjectStore } from '@/store/projectStore'
import { Group, Row } from './inspectorParts'
import { Button } from '@/components/ui/Button'

const cm = (m: number) => Math.round(m * 100)

export function ExtensionTab() {
  const { config, validation } = useEstimate()
  const { addExtension, updateExtension, removeExtension } = useProjectStore()
  const ext = config.extension
  const issues = validation.issues.filter((i) => i.code.startsWith('extension'))

  if (!ext) {
    return (
      <>
        <Group title={t('ext.group')}>
          <Row>
            <p className="py-2 text-xs leading-relaxed text-muted">{t('ext.empty')}</p>
          </Row>
          <Row>
            <div className="grid gap-2">
              {EXTENSION_TYPES.map((type) => (
                <Button key={type} variant="primary" className="w-full" onClick={() => addExtension(type)}>
                  <Plus size={15} aria-hidden /> {t(`ext.type.${type}`)}
                </Button>
              ))}
            </div>
          </Row>
        </Group>
      </>
    )
  }

  return (
    <>
      <Group title={t('ext.group')}>
        <Row>
          <Segmented
            label={t('ext.typeLabel')}
            value={ext.type}
            onChange={(type) => updateExtension({ type: type as ExtensionConfig['type'] })}
            options={EXTENSION_TYPES.map((v) => ({ value: v, label: t(`ext.type.${v}`) }))}
            size="sm"
          />
        </Row>
        <Row>
          <Segmented
            label={t('ext.wall')}
            value={ext.wall}
            onChange={(wall) => updateExtension({ wall: wall as WallId })}
            options={(['front', 'back', 'left', 'right'] as WallId[]).map((w) => ({ value: w, label: t(`wallName.${w}`) }))}
            size="sm"
          />
        </Row>
        <SliderRow label={t('ext.offset')} unit="cm" min={cm(EXTENSION_LIMITS.offsetM.min)} max={cm(EXTENSION_LIMITS.offsetM.max)} step={5} value={cm(ext.offsetM)} onChange={(v) => updateExtension({ offsetM: v / 100 })} />
        <SliderRow label={t('ext.width')} unit="cm" min={cm(EXTENSION_LIMITS.widthM.min)} max={cm(EXTENSION_LIMITS.widthM.max)} step={5} value={cm(ext.widthM)} onChange={(v) => updateExtension({ widthM: v / 100 })} />
        <SliderRow label={t('ext.depth')} unit="cm" min={cm(EXTENSION_LIMITS.depthM.min)} max={cm(EXTENSION_LIMITS.depthM.max)} step={5} value={cm(ext.depthM)} onChange={(v) => updateExtension({ depthM: v / 100 })} />
        <SliderRow label={t('ext.elevation')} unit="cm" min={cm(EXTENSION_LIMITS.deckElevationM.min)} max={cm(EXTENSION_LIMITS.deckElevationM.max)} step={1} value={cm(ext.deckElevationM)} onChange={(v) => updateExtension({ deckElevationM: v / 100 })} />
        <SliderRow label={t('ext.thickness')} unit="cm" min={cm(EXTENSION_LIMITS.deckThicknessM.min)} max={cm(EXTENSION_LIMITS.deckThicknessM.max)} step={1} value={cm(ext.deckThicknessM)} onChange={(v) => updateExtension({ deckThicknessM: v / 100 })} />
      </Group>

      <Group title={t('ext.cover')}>
        <Row>
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>{t('ext.covered')}</span>
            <input type="checkbox" checked={ext.covered} onChange={(e) => updateExtension({ covered: e.target.checked })} />
          </label>
        </Row>
        {ext.covered && (
          <>
            <Row>
              <Segmented
                label={t('ext.roofStyle')}
                value={ext.roofStyle}
                onChange={(roofStyle) => updateExtension({ roofStyle: roofStyle as ExtensionConfig['roofStyle'] })}
                options={(['flat', 'lean-to', 'gable'] as const).map((v) => ({ value: v, label: t(`ext.roof.${v}`) }))}
                size="sm"
              />
            </Row>
            {ext.roofIndependent && ext.roofStyle !== 'flat' && (
              <SliderRow label={t('row.pitch')} unit="°" min={EXTENSION_LIMITS.roofPitchDeg.min} max={EXTENSION_LIMITS.roofPitchDeg.max} step={1} value={ext.roofPitchDeg} onChange={(v) => updateExtension({ roofPitchDeg: v })} />
            )}
            <Row>
              <label className="flex items-center justify-between gap-3 text-sm">
                <span>{t('ext.roofIndependent')}</span>
                <input type="checkbox" checked={ext.roofIndependent} onChange={(e) => updateExtension({ roofIndependent: e.target.checked })} />
              </label>
            </Row>
            {!ext.roofIndependent && (
              <p className="px-2 text-xs text-muted">
                {t('ext.roofConnectedHint')}
                {ext.roofStyle !== 'flat' ? ` · ${ext.roofPitchDeg}°` : ''}
              </p>
            )}
            <Row>
              <Segmented
                label={t('roof.covering')}
                value={ext.roofCovering}
                onChange={(covering) => updateExtension({ roofCovering: covering as ExtensionConfig['roofCovering'] })}
                options={(['timber', 'shingles-red', 'shingles-green', 'steel-moro'] as const).map((c) => ({ value: c, label: t(`roof.${c}`) }))}
                size="sm"
              />
            </Row>
          </>
        )}
      </Group>

      <Group title={t('ext.structure')}>
        <SliderRow label={t('ext.posts')} unit="pz" min={EXTENSION_LIMITS.postCount.min} max={EXTENSION_LIMITS.postCount.max} step={1} value={ext.postCount} onChange={(v) => updateExtension({ postCount: v })} />
        <Row>
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>{t('ext.railing')}</span>
            <input type="checkbox" checked={ext.railing.enabled} onChange={(e) => updateExtension({ railing: { ...ext.railing, enabled: e.target.checked } })} />
          </label>
        </Row>
        {ext.railing.enabled && (
          <>
            <SliderRow label={t('ext.railingHeight')} unit="cm" min={cm(EXTENSION_LIMITS.railingHeightM.min)} max={cm(EXTENSION_LIMITS.railingHeightM.max)} step={1} value={cm(ext.railing.heightM)} onChange={(v) => updateExtension({ railing: { ...ext.railing, heightM: v / 100 } })} />
            <SliderRow label={t('ext.entryGap')} unit="cm" min={0} max={cm(ext.widthM)} step={5} value={cm(ext.railing.entryGapM)} onChange={(v) => updateExtension({ railing: { ...ext.railing, entryGapM: v / 100 } })} />
          </>
        )}
      </Group>

      {issues.length > 0 && (
        <Group title={t('ext.validation')}>
          <Row>
            <ul className="space-y-1 text-xs text-danger">
              {issues.map((i, idx) => (
                <li key={idx}>{t(`ext.issue.${i.code}` as TranslationKey)}</li>
              ))}
            </ul>
          </Row>
        </Group>
      )}

      <Group title={t('ext.actions')}>
        <Row>
          <Button variant="secondary" className="w-full" onClick={removeExtension}>
            <Trash2 size={15} aria-hidden /> {t('ext.remove')}
          </Button>
        </Row>
      </Group>
    </>
  )
}
