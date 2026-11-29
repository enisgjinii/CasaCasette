import { levelsOf } from '@/domain/building/levels'
import { downloadFloorPlan } from '@/lib/downloadPlan'
import { floorLabel } from '@/lib/floorLabel'
import { Box, Download, Ellipsis, FileCheck2, FilePlus2, FolderKanban, FolderOpen, Home, Image, LayoutTemplate, Link2, PenTool, Printer, Redo2, RotateCw, Save, Tags, Undo2, SlidersHorizontal } from 'lucide-react'
import { useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Wordmark } from '@/components/layout/Wordmark'
import { MenuCheck, MenuContent, MenuItem, MenuRoot, MenuSeparator, MenuTrigger } from '@/components/ui/Menu'
import { deserializeCabinConfig } from '@/domain/cabin/schema'
import { downloadScenePng } from '@/lib/capture'
import { downloadProject } from '@/lib/download'
import { t, useLocaleStore } from '@/lib/i18n'
import { encodeShareHash } from '@/lib/share'
import { useProjectStore } from '@/store/projectStore'
import { useProjectLibraryStore } from '@/store/projectLibraryStore'
import { useViewerStore } from '@/store/viewerStore'


const iconBtn = 'grid size-9 shrink-0 place-items-center rounded-full text-ink transition-colors hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-30'

export function TopBar({ onMessage, onNew, onOpenHub, hidden, panelOpen, onTogglePanel }: {
  onMessage(text: string): void
  onNew(): void
  onOpenHub(tab: 'projects' | 'templates'): void
  /** Walk mode hides the project actions. */
  hidden?: boolean
  panelOpen: boolean
  /** Present on wide screens, where the settings panel can be closed. */
  onTogglePanel?(): void
}) {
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
  const saveProject = () => {
    if (save() && saveToLibrary(config)) onMessage(t('bar.savedToast'))
    else onMessage(t('proj.storageError'))
  }
  const exportPng = () => {
    const finish = () => { if (!downloadScenePng(config.name)) onMessage(t('exp.fail')) }
    if (viewer.mode === '3d') { finish(); return }
    window.addEventListener('casa-scene-ready', finish, { once: true })
    viewer.setView('iso')
  }

  return (
    <>
      <header className="pointer-events-none absolute left-2 top-2 z-30 sm:left-3 sm:top-3">
        <div className="studio-glass pointer-events-auto flex h-11 min-w-0 items-center rounded-full px-3">
          <Link to="/" aria-label={t('toolbar.home')} className="shrink-0 rounded-full [&_img]:h-7 [&_img]:w-[108px] [&_img]:mix-blend-multiply max-[360px]:[&_img]:w-[76px]">
            <Wordmark className="[&>span]:hidden sm:[&>span]:inline-flex" />
          </Link>
          <span aria-hidden className="mx-2.5 hidden h-4 w-px bg-line md:block" />
          <span title={t('quote.project')} className="hidden max-w-[220px] truncate text-[12.5px] font-bold text-muted md:block">{config.name || '—'}</span>
          <span aria-hidden className="mx-2.5 h-4 w-px shrink-0 bg-line max-[360px]:mx-1.5" />
          <div role="group" aria-label={t('welcome.lang')} className="flex shrink-0 gap-0.5">
            {([['it', '/flags/it.svg'], ['en', '/flags/gb.svg']] as const).map(([code, flag]) => (
              <button key={code} type="button" lang={code} aria-pressed={locale === code} aria-label={t(`loc.${code}`)} title={t(`loc.${code}`)} onClick={() => setLocale(code)}
                className="grid h-7 w-8 place-items-center rounded-full opacity-55 transition hover:opacity-100 aria-pressed:bg-primary-soft aria-pressed:opacity-100 aria-pressed:ring-1 aria-pressed:ring-secondary max-[360px]:w-7">
                <img src={flag} alt="" className="h-3 w-[18px] rounded-[2px] object-cover shadow-[0_0_0_1px_rgb(25_28_20/0.12)]" />
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className={hidden ? 'hidden' : 'studio-actions studio-glass absolute right-2 top-16 z-30 grid gap-1.5 rounded-2xl p-1.5 sm:right-3 lg:top-3 lg:w-[312px]'}>
        <div className="flex items-center gap-1.5">
          <div role="group" aria-label={t('mode.label')} className="flex flex-1 gap-0.5 rounded-xl bg-field p-0.5">
            {([['plan', t('mode.plan'), PenTool], ['3d', t('mode.3d'), Box]] as const).map(([mode, label, Icon]) => (
              <button key={mode} type="button" aria-pressed={viewer.mode === mode} onClick={() => viewer.setMode(mode)}
                className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-[10px] px-3 text-[12.5px] font-bold text-muted aria-pressed:bg-deep aria-pressed:text-paper">
                <Icon size={14} aria-hidden />
                {label}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => navigate('/preventivo')} className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-forest px-3 text-[12.5px] font-bold text-paper hover:bg-deep">
            <FileCheck2 size={14} aria-hidden />
            {t('bar.quote')}
          </button>
        </div>
        <div className="flex items-center justify-between">
          <button type="button" onClick={undo} disabled={!canUndo} aria-label={t('bar.undo')} title={`${t('bar.undo')} (Ctrl+Z)`} className={iconBtn}><Undo2 size={17} /></button>
          <button type="button" onClick={redo} disabled={!canRedo} aria-label={t('bar.redo')} title={`${t('bar.redo')} (Ctrl+Shift+Z)`} className={iconBtn}><Redo2 size={17} /></button>
          <span aria-hidden className="h-4 w-px bg-line" />
          <button type="button" onClick={onNew} aria-label={t('bar.resetAll')} title={t('bar.resetAll')} className={iconBtn}><RotateCw size={16} /></button>
          <button type="button" onClick={saveProject} aria-label={t('bar.save')} title={t('bar.save')} className={iconBtn}><Save size={17} /></button>
          <span aria-hidden className="h-4 w-px bg-line" />
        <MenuRoot>
          <MenuTrigger label={t('bar.menu')} className="size-9 shrink-0 justify-center rounded-full px-0">
            <Ellipsis size={19} aria-hidden />
          </MenuTrigger>
          <MenuContent align="end">
            <MenuItem icon={<FilePlus2 size={16} />} onSelect={onNew}>{t('proj.new')}</MenuItem>
            <MenuItem icon={<FolderOpen size={16} />} onSelect={() => fileRef.current?.click()}>{t('proj.open')}</MenuItem>
            <MenuItem icon={<Save size={16} />} onSelect={saveProject}>{t('bar.save')}</MenuItem>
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
            <MenuCheck checked={viewer.showRoof} onChange={() => viewer.toggle('showRoof')}>{t('viewmenu.roof')}</MenuCheck>
            <MenuCheck checked={viewer.showGrid} onChange={() => viewer.toggle('showGrid')}>{t('viewmenu.grid')}</MenuCheck>
            <MenuCheck checked={viewer.showCosts} onChange={viewer.setShowCosts}>{t('viewmenu.costs')}</MenuCheck>
            <MenuSeparator />
            <MenuItem icon={<FileCheck2 size={16} />} onSelect={() => navigate('/preventivo')}>{t('proj.quote')}</MenuItem>
            <MenuItem icon={<Tags size={16} />} onSelect={() => navigate('/admin/pricing')}>{t('proj.pricing')}</MenuItem>
            <MenuItem icon={<Home size={16} />} onSelect={() => navigate('/')}>{t('proj.intro')}</MenuItem>
          </MenuContent>
        </MenuRoot>
          {onTogglePanel && !panelOpen && (
            <button type="button" onClick={onTogglePanel} aria-pressed={panelOpen} aria-label={t(panelOpen ? 'insp.close' : 'insp.open')} title={t(panelOpen ? 'insp.close' : 'insp.open')} className={iconBtn}>
              <SlidersHorizontal size={17} />
            </button>
          )}
        </div>
      </div>
      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { void openFile(e.target.files?.[0]); e.target.value = '' }} />
    </>
  )
}
