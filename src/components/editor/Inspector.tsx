import { InteriorTab } from './InteriorTab'
import { PanelRightClose } from 'lucide-react'
import { useEffect, type KeyboardEvent } from 'react'
import { cn } from '@/lib/cn'
import { t } from '@/lib/i18n'
import { useProjectStore } from '@/store/projectStore'
import { useViewerStore, type InspectorTab } from '@/store/viewerStore'
import { ElementsTab } from './ElementsTab'
import { ExtensionTab } from './ExtensionTab'
import { FinishesTab } from './FinishesTab'
import { StructureTab } from './StructureTab'

/** Right-hand settings panel in three tabs; selecting an element jumps to its properties. */
export function Inspector({ onClose, compact }: { onClose?: () => void; compact?: boolean }) {
  const { tab, setTab } = useViewerStore()
  const selection = useProjectStore((s) => s.selection)

  const tabs: { value: InspectorTab; label: string }[] = [
    { value: 'structure', label: t('insp.structure') },
    { value: 'elements', label: t('insp.elements') },
    { value: 'finishes', label: t('insp.finishes') },
    { value: 'extension', label: t('insp.extension') },
    { value: 'interior', label: t('arch.title') },
  ]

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
    if (selection) setTab(['partition', 'room', 'stair', 'furniture', 'drawnWall', 'wallOpening'].includes(selection.kind) ? 'interior' : 'elements')
  }, [selection, setTab])

  return (
    <div className="flex h-full min-h-0 flex-col" role="region" aria-label={t('insp.label')}>
      <div className="flex shrink-0 items-center gap-2 border-b border-line px-4 pt-3">
        <div role="tablist" aria-label={t('insp.label')} onKeyDown={onTabKeyDown} className="flex min-w-0 flex-1 gap-3 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tabs.map((item) => (
            <button
              key={item.value}
              id={`inspector-tab-${item.value}`}
              type="button"
              role="tab"
              aria-selected={tab === item.value}
              aria-controls="inspector-panel"
              tabIndex={tab === item.value ? 0 : -1}
              onClick={() => selectTab(item.value)}
              className={cn(
                'relative shrink-0 whitespace-nowrap px-0 pb-3 text-[11px] font-semibold tracking-[-0.01em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
                tab === item.value ? 'text-ink after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-secondary' : 'text-muted hover:text-ink',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        {onClose && (
          <button type="button" aria-label={t('insp.close')} onClick={onClose} className="grid size-8 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-field hover:text-ink">
            <PanelRightClose size={17} />
          </button>
        )}
      </div>
      <div id="inspector-panel" role="tabpanel" aria-labelledby={`inspector-tab-${tab}`} tabIndex={0} className="thin-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5 pt-4 focus-visible:outline-none">
        {tab === 'interior' && <InteriorTab />}
        {tab === 'structure' && <StructureTab />}
        {tab === 'elements' && <ElementsTab />}
        {tab === 'finishes' && <FinishesTab />}
        {tab === 'extension' && <ExtensionTab />}
      </div>
    </div>
  )
}
