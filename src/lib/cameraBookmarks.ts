import { z } from 'zod'
import { readJson, writeJson } from './storage'

const vector = z.tuple([z.number().finite(), z.number().finite(), z.number().finite()])
const poseSchema = z.object({
  target: vector, offset: vector, halfHeight: z.number().finite().positive(),
  projection: z.enum(['perspective', 'orthographic']),
})
const bookmarkSchema = poseSchema.extend({ id: z.string(), name: z.string().min(1).max(48) })
export type CameraPose = z.infer<typeof poseSchema>
export type CameraBookmark = z.infer<typeof bookmarkSchema>
const key = (projectId: string) => `casacasette:camera-views:v1:${projectId}`

export function readCameraBookmarks(projectId: string): CameraBookmark[] {
  const result = z.array(bookmarkSchema).max(12).safeParse(readJson(key(projectId)))
  return result.success ? result.data : []
}

export function writeCameraBookmarks(projectId: string, items: CameraBookmark[]) {
  return writeJson(key(projectId), items)
}

let reader: (() => CameraPose | null) | null = null
export const captureCameraPose = () => reader?.() ?? null
export function registerCameraReader(read: () => CameraPose | null) {
  reader = read
  return () => { if (reader === read) reader = null }
}
