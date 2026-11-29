import { GizmoHelper, GizmoViewcube } from '@react-three/drei'
import { useThree, type ThreeEvent } from '@react-three/fiber'
import { t } from '@/lib/i18n'
import { useViewerStore, type ViewPreset } from '@/store/viewerStore'

const faces: [ViewPreset, ViewPreset, ViewPreset, null, ViewPreset, ViewPreset] =
  ['right', 'left', 'top', null, 'front', 'back']

function chooseDirection(event: ThreeEvent<MouseEvent>): null {
  event.stopPropagation()
  const viewer = useViewerStore.getState()
  if (event.object.position.lengthSq() > 0) {
    const { x, y, z } = event.object.position
    if (y >= 0) viewer.setOrbitDirection([Math.sign(x), Math.sign(y), Math.sign(z)])
    return null
  }
  const view = event.faceIndex == null ? null : faces[Math.floor(event.faceIndex / 2)]
  if (view) viewer.setView(view)
  return null
}

export function OrientationCube({ insetRight }: { insetRight: number }) {
  const width = useThree((state) => state.size.width)
  if (width < 640) return null
  return <GizmoHelper alignment="top-right" margin={[insetRight + 63, width < 1024 ? 176 : 154]}>
    <GizmoViewcube
      faces={[t('cam.right'), t('cam.left'), t('arch.top'), '', t('cam.front'), t('cam.back')]}
      color="#f5f3e9"
      hoverColor="#c7d99b"
      textColor="#234023"
      strokeColor="#aeb7a1"
      font="bold 19px sans-serif"
      onClick={chooseDirection}
    />
  </GizmoHelper>
}
