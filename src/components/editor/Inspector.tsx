import { ContextInspector } from './ContextInspector'
import { DoorOpen, Fence, House, Paintbrush, PanelRightClose, Sofa } from 'lucide-react'
import { gsap } from 'gsap'
import { useEffect, useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import { useMotion } from '@/hooks/useMotion'
import { cn } from '@/lib/cn'
import { t } from '@/lib/i18n'
import { useProjectStore } from '@/store/projectStore'
import { useViewerStore, type InspectorTab } from '@/store/viewerStore'
import { ElementsTab } from './ElementsTab'
import { ExtensionTab } from './ExtensionTab'
import { FinishesTab } from './FinishesTab'
import { StructureTab } from './StructureTab'
import { InteriorTab } from './InteriorTab'

/** Right-hand settings panel with a compact icon tab strip; selecting an element jumps to its properties. */
export function Inspector({ onClose, compact }: { onClose?: () => void; compact?: boolean }) {
  const { tab: requestedTab, setTab } = useViewerStore()
  const carport = useProjectStore((s) => Boolean(s.config.carport))
  const tab = carport && requestedTab !== 'structure' && requestedTab !== 'finishes' ? 'structure' : requestedTab
  const selection = useProjectStore((s) => s.selection)
  const motion = useMotion()
  const panel = useRef<HTMLDivElement>(null)

  // Settings cards slide in one after another when the tab changes.
  useLayoutEffect(() => {
    if (!motion || !panel.current) return
    const context = gsap.context(() => {
      gsap.from(Array.from(panel.current!.children), { y: 18, autoAlpha: 0, duration: 0.45, stagger: 0.06, ease: 'power3.out', clearProps: 'transform,opacity,visibility' })
    })
    return () => context.revert()
  }, [tab, motion])

  const tabs: { value: InspectorTab; label: string; icon: typeof House }[] = [
    { value: 'structure', label: t('insp.structure'), icon: House },
    { value: 'elements', label: t('insp.elements'), icon: DoorOpen },
    { value: 'finishes', label: t('insp.finishes'), icon: Paintbrush },
    { value: 'extension', label: t('insp.extension'), icon: Fence },
    { value: 'interior', label: t('arch.title'), icon: Sofa },
  ]
  if (carport) tabs.splice(0, tabs.length, ...tabs.filter(({ value }) => value === 'structure' || value === 'finishes'))

  const selectTab = (next: InspectorTab) => {
    setTab(next)
    if (compact) useViewerStore.setState({ inspectorOpen: true })
  }

  const onTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = tabs.findIndex((item) => item.value === tab)
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length
    if (event.key === 'Home') nextIndex = 0
    if (event.key === 'End') nextIndex = tabs.length - 1
    if (nextIndex === null) return
    event.preventDefault()
    const next = tabs[nextIndex]!
    selectTab(next.value)
    document.getElementById(`inspector-tab-${next.value}`)?.focus()
  }

  useEffect(() => {
    if (selection && selection.kind !== 'context') setTab(selection.kind === 'extension' ? 'extension' : ['partition', 'room', 'stair', 'furniture', 'drawnWall', 'wallOpening'].includes(selection.kind) ? 'interior' : 'elements')
  }, [selection, setTab])

  return (
    <div className="flex h-full min-h-0 flex-col" role="region" aria-label={t('insp.label')}>
      <div className="flex shrink-0 items-center justify-between gap-2 py-1.5 pl-3.5 pr-2">
        <h2 className="min-w-0 font-display text-[14px] font-bold">{t('insp.title')}</h2>
        {onClose && (
          <button type="button" aria-label={t('insp.close')} onClick={onClose} className="grid size-8 shrink-0 place-items-center rounded-[8px] text-muted transition-colors hover:bg-black/5 hover:text-ink">
            <PanelRightClose size={16} />
          </button>
        )}
      </div>

      <div role="tablist" aria-label={t('insp.label')} onKeyDown={onTabKeyDown} className="mx-2 mb-2 flex shrink-0 gap-0.5 overflow-x-auto rounded-[10px] bg-field p-[3px] ring-1 ring-inset ring-black/[0.045] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map((item) => {
          const Icon = item.icon
          const active = tab === item.value
          return (
            <button
              key={item.value}
              id={`inspector-tab-${item.value}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls="inspector-panel"
              tabIndex={active ? 0 : -1}
              onClick={() => selectTab(item.value)}
              className={cn(
                'flex min-w-0 flex-1 flex-col items-center gap-1 rounded-[7px] px-1 py-1.5 text-[9.5px] font-bold leading-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary',
                active ? 'bg-paper text-ink shadow-[0_1px_2px_rgb(25_28_20/0.12),0_0_0_0.5px_rgb(25_28_20/0.05)]' : 'text-muted hover:text-ink',
              )}
            >
              <Icon size={14} aria-hidden className={active ? 'text-secondary' : undefined} />
              <span className="max-w-full truncate">{item.label}</span>
            </button>
          )
        })}
      </div>

      <div ref={panel} id="inspector-panel" role="tabpanel" aria-labelledby={`inspector-tab-${tab}`} tabIndex={0} className="thin-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3 pt-0.5 focus-visible:outline-none">
        {selection?.kind === 'context' && <ContextInspector id={selection.id} />}
        {tab === 'interior' && <InteriorTab />}
        {tab === 'structure' && <StructureTab />}
        {tab === 'elements' && <ElementsTab />}
        {tab === 'finishes' && <FinishesTab />}
        {tab === 'extension' && <ExtensionTab />}
      </div>
    </div>
  )
}
