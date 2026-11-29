import { Layers3 } from 'lucide-react'
import { useState } from 'react'
import { WALL_IDS } from '@/domain/cabin/types'
import { openingLabel } from '@/data/openingCatalog'
import { CONTEXT_ASSETS, contextPlacements } from '@/domain/context/context'
import { t, type TranslationKey } from '@/lib/i18n'
import { useProjectStore, type Selection } from '@/store/projectStore'
import { useViewerStore, type SceneLayer } from '@/store/viewerStore'
import { MenuCheck, MenuContent, MenuItem, MenuRoot, MenuSeparator, MenuSub, MenuTrigger } from '@/components/ui/Menu'

type Entry = { label: string; selection: NonNullable<Selection> }
type Layer = SceneLayer | 'roof' | 'context' | 'dimensions' | 'shadows'
const buildingLayers: SceneLayer[] = ['structure', 'floor', 'walls', 'openings', 'interior', 'furniture', 'extension']

export function SceneHierarchy() {
  const config = useProjectStore((state) => state.config)
  const selection = useProjectStore((state) => state.selection)
  const viewer = useViewerStore()
  const [previous, setPrevious] = useState<Pick<typeof viewer, 'hiddenLayers' | 'showRoof' | 'showContext'> | null>(null)
  const walls = [...WALL_IDS.filter((wall) => !(config.openFront && wall === 'front')),
    ...(config.footprint?.shape === 'corner' ? ['corner' as const] : [])]
  const entries: Partial<Record<Layer, Entry[]>> = {
    walls: config.carport ? [] : walls.map((wall) => ({ label: t(`wallName.${wall}`), selection: { kind: 'wall', wall } })),
    openings: config.openings.map((opening) => ({ label: `${openingLabel(opening.variant)} · ${t(`wallName.${opening.wall}`)}`, selection: { kind: 'opening', id: opening.id } })),
    interior: [
      ...(config.partitions ?? []).map((item, index) => ({ label: `${t('hierarchy.partition')} ${index + 1}`, selection: { kind: 'partition' as const, id: item.id } })),
      ...(config.walls ?? []).map((item, index) => ({ label: `${t('hierarchy.partition')} ${index + 1 + (config.partitions?.length ?? 0)}`, selection: { kind: 'drawnWall' as const, id: item.id } })),
    ],
    furniture: (config.furniture ?? []).map((item) => ({ label: t(`furniture.${item.kind}` as TranslationKey), selection: { kind: 'furniture', id: item.id } })),
    extension: config.extension ? [{ label: t('insp.extension'), selection: { kind: 'extension' } }] : [],
    context: contextPlacements(config).map((item) => ({ label: CONTEXT_ASSETS[item.asset].name, selection: { kind: 'context', id: item.id } })),
  }
  const special = {
    roof: { visible: viewer.showRoof, set: (showRoof: boolean) => useViewerStore.setState({ showRoof }) },
    context: { visible: viewer.showContext, set: (value: boolean) => { if (value !== viewer.showContext) viewer.toggle('showContext') } },
    dimensions: { visible: viewer.showDimensions, set: (showDimensions: boolean) => useViewerStore.setState({ showDimensions }) },
    shadows: { visible: viewer.presentation.shadows, set: (shadows: boolean) => viewer.setPresentation({ ...viewer.presentation, shadows }) },
  }
  const control = (layer: Layer): { visible: boolean; set(value: boolean): void } => {
    if (layer in special) return special[layer as keyof typeof special]
    return { visible: !viewer.hiddenLayers[layer as SceneLayer], set: (visible) => viewer.setLayerVisible(layer as SceneLayer, visible) }
  }
  const isolate = (layer: Layer) => {
    const { hiddenLayers, showRoof, showContext } = useViewerStore.getState()
    if (!previous) setPrevious({ hiddenLayers, showRoof, showContext })
    useViewerStore.setState({
      hiddenLayers: { ...hiddenLayers, ...Object.fromEntries(buildingLayers.map((key) => [key, key !== layer])) },
      showRoof: layer === 'roof', showContext: layer === 'context',
    })
  }
  const focus = (layer: Layer, entry: Entry) => {
    control(layer).set(true)
    if (viewer.section.axis !== 'off') viewer.setSection({ axis: 'off' })
    if (viewer.measuring) viewer.setMeasuring(false)
    useProjectStore.getState().select(entry.selection)
    viewer.requestZoom('focus')
  }
  const row = (layer: Layer, canIsolate = true) => {
    const { visible, set } = control(layer)
    const label = t(`hierarchy.${layer}`)
    return <MenuSub key={layer} label={label}>
      <MenuCheck checked={visible} onChange={set}>{t('hierarchy.visible')}</MenuCheck>
      {canIsolate && <MenuItem onSelect={() => isolate(layer)}>{t('hierarchy.isolate')}</MenuItem>}
      {entries[layer]?.map((entry, index) => <MenuItem key={index} onSelect={() => focus(layer, entry)}>
        {JSON.stringify(selection) === JSON.stringify(entry.selection) && <span aria-hidden>✓</span>}{entry.label}
      </MenuItem>)}
    </MenuSub>
  }
  return <MenuRoot>
    <MenuTrigger label={t('hierarchy.title')} className="h-9 w-9 shrink-0 justify-center rounded-full px-0"><Layers3 size={17} aria-hidden /></MenuTrigger>
    <MenuContent>
      <MenuSub label={t('hierarchy.building')}>
        {(['structure', 'floor', 'walls', 'openings', 'interior', 'roof', 'extension', 'furniture', 'context'] as const).map((layer) => row(layer))}
      </MenuSub>
      {(['dimensions', 'ground', 'environment', 'shadows'] as const).map((layer) => row(layer, false))}
      <MenuSeparator />
      {previous && <MenuItem onSelect={() => {
        if (previous) useViewerStore.setState(previous)
        setPrevious(null)
      }}>{t('hierarchy.restore')}</MenuItem>}
      <MenuItem onSelect={() => {
        useViewerStore.setState({ hiddenLayers: {}, showRoof: true, showContext: true, showDimensions: true })
        viewer.setPresentation({ ...viewer.presentation, shadows: true })
        setPrevious(null)
      }}>{t('hierarchy.showAll')}</MenuItem>
    </MenuContent>
  </MenuRoot>
}
