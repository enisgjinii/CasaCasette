import { Component, lazy, Suspense, useState, type ReactNode } from 'react'
import { t } from '@/lib/i18n'
import type { Props as SceneProps } from './sceneProps'

const loadScene = () => import('./Scene')
const Scene = lazy(loadScene)

/** Starts downloading the 3D scene chunk early (called when the editor opens) so switching to 3D is instant. */
export const preloadScene = (): void => {
  void loadScene()
}

export function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
  } catch {
    return false
  }
}

class Boundary extends Component<{ children: ReactNode; onRetry(): void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown) {
    console.error('3D viewer failed', error)
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <Fallback message={t('view.error')}>
        <button
          type="button"
          className="mt-3 rounded-[8px] border border-line bg-paper px-3 py-1.5 text-sm font-medium"
          onClick={() => {
            this.setState({ failed: false })
            this.props.onRetry()
          }}
        >
          {t('view.retry')}
        </button>
      </Fallback>
    )
  }
}

function Fallback({ message, children }: { message: string; children?: ReactNode }) {
  return (
    <div role="alert" className="flex h-full w-full flex-col items-center justify-center p-8 text-center text-sm text-muted">
      <p className="max-w-sm">{message}</p>
      {children}
    </div>
  )
}

/** Lazy-loaded WebGL canvas with a graceful fallback when WebGL is missing or the scene crashes. */
export function Viewer3D(props: SceneProps) {
  const [attempt, setAttempt] = useState(0)
  const [supported] = useState(hasWebGL)
  if (!supported) return <Fallback message={t('view.noWebgl')} />
  return (
    <Boundary onRetry={() => setAttempt((n) => n + 1)} key={attempt}>
      <Suspense fallback={<div className="flex h-full items-center justify-center text-sm text-muted">{t('app.loading3d')}</div>}>
        <Scene {...props} />
      </Suspense>
    </Boundary>
  )
}
