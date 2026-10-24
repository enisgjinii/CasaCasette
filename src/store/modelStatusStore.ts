import { create } from 'zustand'

interface ModelStatus {
  /** Models currently being fetched / parsed. */
  pending: number
  /** Source paths of models that could not be used (a simplified mesh is shown instead). */
  failed: string[]
  begin(): void
  end(failedPath?: string): void
}

export const useModelStatus = create<ModelStatus>((set) => ({
  pending: 0,
  failed: [],
  begin: () => set((s) => ({ pending: s.pending + 1 })),
  end: (failedPath) =>
    set((s) => ({
      pending: Math.max(0, s.pending - 1),
      failed: failedPath && !s.failed.includes(failedPath) ? [...s.failed, failedPath] : s.failed,
    })),
}))
