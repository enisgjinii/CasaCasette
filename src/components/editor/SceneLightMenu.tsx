import { Sun } from 'lucide-react'
import { t, type TranslationKey } from '@/lib/i18n'
import { DEFAULT_SCENE_PRESENTATION, useViewerStore, type ScenePresentation } from '@/store/viewerStore'
import { MenuCheck, MenuContent, MenuItem, MenuRadio, MenuRange, MenuRoot, MenuSeparator, MenuSub, MenuTrigger } from '@/components/ui/Menu'

export function SceneLightMenu() {
  const light = useViewerStore((state) => state.presentation)
  const setLight = useViewerStore((state) => state.setPresentation)
  const change = (values: Partial<ScenePresentation>) => setLight({ ...light, ...values })
  const slider = (key: 'exposure' | 'azimuth' | 'elevation' | 'sunlight' | 'ambientLight' | 'interiorBrightness', label: TranslationKey, min: number, max: number, step: number) =>
    <MenuRange label={t(label)} text={`${t(label)} · ${Math.round(light[key] * 100) / 100}`} value={light[key]} min={min} max={max} step={step}
      onChange={(value) => change({ [key]: value })} />
  return <MenuRoot>
    <MenuTrigger label={t('scene.environment')} className="h-9 w-9 shrink-0 justify-center rounded-full px-0"><Sun size={16} aria-hidden /></MenuTrigger>
    <MenuContent>
      <MenuRadio value={light.environment} onChange={(environment) => change({ environment })}
        options={(['garden', 'studio'] as const).map((value) => ({ value, label: t(`scene.${value}`) }))} />
      <MenuSeparator />
      <MenuRadio value={light.time} // Night with every lamp off reads as a broken scene, so it switches the interior light on.
        onChange={(time) => change(time === 'night' && light.interior === 'off' ? { time, interior: 'warm' } : { time })}
        options={(['day', 'evening', 'night'] as const).map((value) => ({ value, label: t(`scene.${value}`) }))} />
      <MenuSeparator />
      <MenuSub label={t('scene.interior')}>
        <MenuRadio value={light.interior} onChange={(interior) => change({ interior })}
          options={(['off', 'warm', 'neutral'] as const).map((value) => ({ value, label: t(`scene.interior.${value}`) }))} />
      </MenuSub>
      <MenuCheck checked={light.shadows} onChange={(shadows) => change({ shadows })}>{t('scene.shadows')}</MenuCheck>
      <MenuSub label={t('scene.advanced')}>
        {slider('exposure', 'scene.exposure', 0.65, 1.25, 0.05)}
        {slider('azimuth', 'scene.azimuth', 0, 360, 1)}
        {slider('elevation', 'scene.elevation', 5, 85, 1)}
        {slider('sunlight', 'scene.sunlight', 0, 160, 5)}
        {slider('ambientLight', 'scene.ambientLight', 0, 150, 5)}
        {light.interior !== 'off' && slider('interiorBrightness', 'scene.interiorBrightness', 10, 150, 5)}
      </MenuSub>
      <MenuItem onSelect={() => setLight(DEFAULT_SCENE_PRESENTATION)}>{t('scene.reset')}</MenuItem>
    </MenuContent>
  </MenuRoot>
}
