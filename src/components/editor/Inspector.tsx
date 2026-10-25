import { InteriorTab } from './InteriorTab'
import { PanelRightClose } from 'lucide-react'
import { useEffect } from 'react'
import { Segmented } from '@/components/ui/Segmented'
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

  useEffect(() => {
    if (selection) setTab(['partition', 'room', 'stair', 'furniture', 'drawnWall', 'wallOpening'].includes(selection.kind) ? 'interior' : 'elements')
  }, [selection, setTab])

  return (
    <div className="flex h-full min-h-0 flex-col" role="region" aria-label={t('insp.label')}>
      <div className="flex shrink-0 items-center gap-2 px-3.5 pb-2 pt-3">
        <Segmented<InspectorTab>
          label={t('insp.label')}
          hideLabel
          size="sm"
          className="min-w-0 flex-1"
          value={tab}
          onChange={(v) => {
            setTab(v)
            if (compact) useViewerStore.setState({ inspectorOpen: true })
          }}
          options={[
            { value: 'structure', label: t('insp.structure') },
            { value: 'elements', label: t('insp.elements') },
            { value: 'finishes', label: t('insp.finishes') },
            { value: 'extension', label: t('insp.extension') },
            { value: 'interior', label: t('arch.title') },
          ]}
        />
        {onClose && (
          <button type="button" aria-label={t('insp.close')} onClick={onClose} className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-black/5">
            <PanelRightClose size={17} />
          </button>
        )}
      </div>
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 pb-4 pt-2">
        {tab === 'interior' && <InteriorTab />}
        {tab === 'structure' && <StructureTab />}
        {tab === 'elements' && <ElementsTab />}
        {tab === 'finishes' && <FinishesTab />}
        {tab === 'extension' && <ExtensionTab />}
      </div>
    </div>
  )
}
