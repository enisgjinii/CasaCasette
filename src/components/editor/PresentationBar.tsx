import { SceneLightMenu } from './SceneLightMenu'
import { Bookmark, Camera, Expand, RotateCw, X } from 'lucide-react'
import { useState } from 'react'
import { useMotion } from '@/hooks/useMotion'
import { captureCameraPose, readCameraBookmarks, writeCameraBookmarks, type CameraBookmark } from '@/lib/cameraBookmarks'
import { captureScene, downloadCapturedPng, type ImageCaptureOptions } from '@/lib/capture'
import { t } from '@/lib/i18n'
import { newId } from '@/lib/id'
import { useViewerStore } from '@/store/viewerStore'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Dialog'
import { MenuCheck, MenuContent, MenuItem, MenuRadio, MenuRoot, MenuSeparator, MenuSub, MenuTrigger } from '@/components/ui/Menu'

const iconButton = 'grid size-9 shrink-0 place-items-center rounded-full transition-colors hover:bg-black/5 aria-pressed:bg-deep aria-pressed:text-paper disabled:opacity-40'
const field = 'rounded-md border border-line bg-field px-2 py-2 text-sm'

function BookmarkMenu({ projectId }: { projectId: string }) {
  const [items, setItems] = useState(() => readCameraBookmarks(projectId))
  const [editing, setEditing] = useState<CameraBookmark | null>(null)
  const [name, setName] = useState('')
  const store = useViewerStore()
  const save = (next: CameraBookmark[]) => {
    setItems(next)
    if (!writeCameraBookmarks(projectId, next)) store.setToast(t('proj.storageError'))
  }
  const edit = (bookmark: CameraBookmark) => { setName(bookmark.name); setEditing(bookmark) }
  return <>
    <MenuRoot>
      <MenuTrigger label={t('present.bookmarks')} className="w-9 shrink-0 justify-center rounded-full px-0">
        <Bookmark size={16} aria-hidden />
      </MenuTrigger>
      <MenuContent>
        {items.length < 12 && <MenuItem onSelect={() => {
          const pose = captureCameraPose()
          if (pose) edit({ ...pose, id: newId('view'), name: t('present.viewName', { number: items.length + 1 }) })
        }}>{t('present.saveView')}</MenuItem>}
        {items.length > 0 && <MenuSeparator />}
        {items.map((bookmark) => <MenuSub key={bookmark.id} label={bookmark.name}>
          <MenuItem onSelect={() => store.recallCamera(bookmark)}>{t('present.restoreView')}</MenuItem>
          <MenuItem onSelect={() => edit(bookmark)}>{t('present.renameView')}</MenuItem>
          <MenuItem onSelect={() => save(items.filter((item) => item.id !== bookmark.id))}>{t('present.deleteView')}</MenuItem>
        </MenuSub>)}
      </MenuContent>
    </MenuRoot>
    <Sheet open={editing !== null} onOpenChange={(open) => { if (!open) setEditing(null) }} title={t('present.bookmarks')} className="max-w-sm">
      <form className="flex gap-2 p-4" onSubmit={(event) => {
        event.preventDefault()
        if (!editing || !name.trim()) return
        const next = { ...editing, name: name.trim() }
        save(items.some((item) => item.id === next.id) ? items.map((item) => item.id === next.id ? next : item) : [...items, next])
        setEditing(null)
      }}>
        <input className={`${field} min-w-0 flex-1`} value={name} maxLength={48} required aria-label={t('present.bookmarkName')} onChange={(event) => setName(event.currentTarget.value)} />
        <Button type="submit">{t('bar.save')}</Button>
      </form>
    </Sheet>
  </>
}

function ExportImage({ name }: { name: string }) {
  const [open, setOpen] = useState(false)
  const [preview, setPreview] = useState('')
  const [options, setOptions] = useState<ImageCaptureOptions>({ ratio: 'current', resolution: 'high', transparent: false })
  const set = (changes: Partial<ImageCaptureOptions>) => {
    const next = { ...options, ...changes }
    setOptions(next)
    setPreview(captureScene({ ...next, resolution: 'standard' }))
  }
  return <>
    <button type="button" className={iconButton} title={t('present.export')} aria-label={t('present.export')} onClick={() => {
      useViewerStore.getState().setTurntable(false)
      setPreview(captureScene({ ...options, resolution: 'standard' }))
      setOpen(true)
    }}><Camera size={17} aria-hidden /></button>
    <Sheet open={open} onOpenChange={setOpen} title={t('present.export')} className="max-w-lg">
      <div className="grid gap-3 p-4">
        {preview ? <img src={preview} alt={t('present.preview')} className="mx-auto max-h-[42dvh] w-auto rounded-lg border border-line bg-wash object-contain" />
          : <p role="alert" className="text-sm">{t('exp.fail')}</p>}
        <div className="grid grid-cols-2 gap-2">
          <label className="grid gap-1 text-xs">{t('present.format')}
            <select className={field} value={options.ratio} onChange={(event) => set({ ratio: event.currentTarget.value as ImageCaptureOptions['ratio'] })}>
              {(['current', 'square', 'classic', 'wide', 'portrait'] as const).map((value) => <option key={value} value={value}>{t(`present.${value}`)}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-xs">{t('present.resolution')}
            <select className={field} value={options.resolution} onChange={(event) => setOptions({ ...options, resolution: event.currentTarget.value as ImageCaptureOptions['resolution'] })}>
              {(['standard', 'high', '4k'] as const).map((value) => <option key={value} value={value}>{t(`present.${value}`)}</option>)}
            </select>
          </label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={options.transparent}
            onChange={(event) => set({ transparent: event.currentTarget.checked, includeGround: !event.currentTarget.checked })} />{t('present.transparent')}</label>
          {(['includeContext', 'includeGround', 'includeShadows'] as const).map((key) => <label key={key} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={options[key] !== false} onChange={(event) => set({ [key]: event.currentTarget.checked })} />{t(`present.${key}`)}
          </label>)}
        </div>
        <Button disabled={!preview} onClick={() => {
          const png = captureScene(options)
          if (png) downloadCapturedPng(name, png)
          else useViewerStore.getState().setToast(t('exp.fail'))
        }}>{t('present.download')}</Button>
      </div>
    </Sheet>
  </>
}

export function PresentationBar({ projectId, name, fullscreen }: { projectId: string; name: string; fullscreen(): void }) {
  const viewer = useViewerStore()
  const motion = useMotion()
  return <div role="toolbar" aria-label={t('present.title')} className="studio-glass pointer-events-auto flex items-center gap-1 rounded-full p-1 text-ink">
    <button type="button" className={iconButton} title={t('present.exit')} aria-label={t('present.exit')} onClick={() => viewer.setPresenting(false)}><X size={17} aria-hidden /></button>
    {document.fullscreenEnabled && <button type="button" className={iconButton} title={t('present.fullscreen')} aria-label={t('present.fullscreen')} onClick={fullscreen}><Expand size={16} aria-hidden /></button>}
    <BookmarkMenu key={projectId} projectId={projectId} />
    <SceneLightMenu />
    {motion && <MenuRoot>
      <MenuTrigger label={t('present.turntable')} className="w-9 shrink-0 justify-center rounded-full px-0"><RotateCw size={16} aria-hidden /></MenuTrigger>
      <MenuContent>
        <MenuCheck checked={viewer.turntable} onChange={viewer.setTurntable}>{t('present.turntable')}</MenuCheck>
        <MenuRadio value={String(Math.abs(viewer.turntableSpeed))} onChange={(value) => viewer.setTurntableSpeed(Math.sign(viewer.turntableSpeed) * Number(value))}
          options={[
            { value: '0.35', label: t('present.slow') },
            { value: '0.7', label: t('present.medium') },
            { value: '1.25', label: t('present.fast') },
          ]} />
        <MenuItem onSelect={() => viewer.setTurntableSpeed(-viewer.turntableSpeed)}>{t('present.reverse')}</MenuItem>
      </MenuContent>
    </MenuRoot>}
    <ExportImage name={name} />
  </div>
}
