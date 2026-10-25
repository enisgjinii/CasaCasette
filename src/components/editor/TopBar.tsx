import { levelsOf } from '@/domain/building/levels'
import { downloadFloorPlan } from '@/lib/downloadPlan'
import { floorLabel } from './FloorManager'
import { Download, Ellipsis, FileCheck2, FilePlus2, FolderKanban, FolderOpen, Home, Image, LayoutTemplate, Link2, Printer, Redo2, Save, Tags, Undo2 } from 'lucide-react'
import { useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Wordmark } from '@/components/layout/Wordmark'
import { Button } from '@/components/ui/Button'
import { MenuCheck, MenuContent, MenuItem, MenuRadio, MenuRoot, MenuSeparator, MenuTrigger } from '@/components/ui/Menu'
import { Segmented } from '@/components/ui/Segmented'
import { deserializeCabinConfig } from '@/domain/cabin/schema'
import { downloadScenePng } from '@/lib/capture'
import { downloadProject } from '@/lib/download'
import { t, useLocaleStore, type Locale } from '@/lib/i18n'
import { encodeShareHash } from '@/lib/share'
import { useProjectStore } from '@/store/projectStore'
import { useProjectLibraryStore } from '@/store/projectLibraryStore'
import { useViewerStore, type ViewMode } from '@/store/viewerStore'

const iconBtn = 'grid size-9 shrink-0 place-items-center rounded-full text-ink transition-colors hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent'

export function TopBar({ onMessage, onNew, onOpenHub }: { onMessage(text: string): void; onNew(): void; onOpenHub(tab: 'projects' | 'templates'): void }) {
  const navigate = useNavigate()
  const config = useProjectStore((s) => s.config)
  const canUndo = useProjectStore((s) => s.past.length > 0)
  const canRedo = useProjectStore((s) => s.future.length > 0)
  const { undo, redo, save, load } = useProjectStore()
  const saveToLibrary = useProjectLibraryStore((s) => s.save)
  const viewer = useViewerStore()
  const locale = useLocaleStore((s) => s.locale)
  const setLocale = useLocaleStore((s) => s.setLocale)
  const fileRef = useRef<HTMLInputElement>(null)

  const share = async () => {
    const hash = encodeShareHash(config)
    if (hash.length > 20_003) { onMessage(t('arch.shareLimit')); return }
    const url = `${location.origin}/configurator${hash}`
    try {
      await navigator.clipboard.writeText(url)
      onMessage(t('toolbar.shared'))
    } catch {
      window.prompt(t('proj.share'), url)
    }
  }
  const openFile = async (file: File | undefined) => {
    if (!file) return
    const res = deserializeCabinConfig(await file.text())
    if (res.ok) load(res.value)
    else onMessage(t('toolbar.fileInvalid', { error: res.error }))
  }
  const exportPng = () => {
    const finish = () => { if (!downloadScenePng(config.name)) onMessage(t('exp.fail')) }
    if (viewer.mode === '3d') { finish(); return }
    window.addEventListener('casa-scene-ready', finish, { once: true })
    viewer.setView('iso')
  }

  return (
    <header className="glass relative z-30 grid h-[52px] shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-none px-2.5 shadow-[0_0.5px_0_rgb(0_0_0/0.1)] sm:px-4">
      <div className="flex min-w-0 items-center gap-1">
        <Link to="/" aria-label={t('toolbar.home')} className="shrink-0 rounded-full pr-1">
          <Wordmark className="[&>span]:hidden sm:[&>span]:inline" />
        </Link>
        <span className="mx-1 hidden h-4 w-px bg-black/12 lg:block" />
        <span className="hidden max-w-[200px] truncate font-display text-[14px] font-bold lg:block">{config.name || '—'}</span>
      </div>

      <Segmented<ViewMode>
        label={t('mode.label')}
        hideLabel
        size="sm"
        value={viewer.mode}
        onChange={viewer.setMode}
        className="w-[140px] sm:w-[170px]"
        options={[{ value: 'plan', label: t('mode.plan') }, { value: '3d', label: t('mode.3d') }]}
      />

      <div className="flex items-center justify-end gap-0.5">
        <button type="button" onClick={undo} disabled={!canUndo} aria-label={t('bar.undo')} title={`${t('bar.undo')} (Ctrl+Z)`} className={iconBtn}><Undo2 size={18} /></button>
        <button type="button" onClick={redo} disabled={!canRedo} aria-label={t('bar.redo')} title={`${t('bar.redo')} (Ctrl+Shift+Z)`} className={iconBtn}><Redo2 size={18} /></button>

        <MenuRoot>
          <MenuTrigger label={t('bar.menu')} className="size-9 justify-center px-0">
            <Ellipsis size={19} aria-hidden />
          </MenuTrigger>
          <MenuContent align="end">
            <MenuItem icon={<FilePlus2 size={16} />} onSelect={onNew}>{t('proj.new')}</MenuItem>
            <MenuItem icon={<FolderOpen size={16} />} onSelect={() => fileRef.current?.click()}>{t('proj.open')}</MenuItem>
            <MenuItem icon={<Save size={16} />} onSelect={() => { if (save() && saveToLibrary(config)) onMessage(t('bar.savedToast')); else onMessage(t('proj.storageError')) }}>{t('bar.save')}</MenuItem>
            <MenuItem icon={<FolderKanban size={16} />} onSelect={() => onOpenHub('projects')}>{t('hub.projects')}</MenuItem>
            <MenuItem icon={<LayoutTemplate size={16} />} onSelect={() => onOpenHub('templates')}>{t('hub.templates')}</MenuItem>
            <MenuSeparator />
            <MenuItem icon={<Image size={16} />} onSelect={() => {
              const building = levelsOf(config)
              const index = building.floors.findIndex((f) => f.id === building.activeFloorId)
              const floor = building.floors[index]!
              void downloadFloorPlan(config, floor, floorLabel(floor.name, index), t('arch.concept')).catch(() => onMessage(t('exp.fail')))
            }}>{t('arch.exportPlan')}</MenuItem>
            <MenuItem icon={<Image size={16} />} onSelect={exportPng}>{t('exp.png')}</MenuItem>
            <MenuItem icon={<Printer size={16} />} onSelect={() => navigate('/preventivo?print=1')}>{t('exp.pdf')}</MenuItem>
            <MenuItem icon={<Download size={16} />} onSelect={() => downloadProject(config)}>{t('proj.download')}</MenuItem>
            <MenuItem icon={<Link2 size={16} />} onSelect={share}>{t('proj.share')}</MenuItem>
            <MenuSeparator />
            <MenuCheck checked={viewer.showDimensions} onChange={() => viewer.toggle('showDimensions')}>{t('viewmenu.dimensions')}</MenuCheck>
            <MenuCheck checked={viewer.showRoof} onChange={() => viewer.toggle('showRoof')}>{t('viewmenu.roof')}</MenuCheck>
            <MenuCheck checked={viewer.showGrid} onChange={() => viewer.toggle('showGrid')}>{t('viewmenu.grid')}</MenuCheck>
            <MenuCheck checked={viewer.showCosts} onChange={viewer.setShowCosts}>{t('viewmenu.costs')}</MenuCheck>
            <MenuSeparator />
            <MenuRadio<Locale>
              value={locale}
              onChange={setLocale}
              options={[{ value: 'it', label: t('loc.it') }, { value: 'en', label: t('loc.en') }]}
            />
            <MenuSeparator />
            <MenuItem icon={<FileCheck2 size={16} />} onSelect={() => navigate('/preventivo')}>{t('proj.quote')}</MenuItem>
            <MenuItem icon={<Tags size={16} />} onSelect={() => navigate('/admin/pricing')}>{t('proj.pricing')}</MenuItem>
            <MenuItem icon={<Home size={16} />} onSelect={() => navigate('/')}>{t('proj.intro')}</MenuItem>
          </MenuContent>
        </MenuRoot>

        <span className="ml-1 hidden sm:block">
          <Button variant="primary" size="sm" onClick={() => navigate('/preventivo')}>
            {t('bar.quote')}
          </Button>
        </span>
      </div>
      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { void openFile(e.target.files?.[0]); e.target.value = '' }} />
    </header>
  )
}
