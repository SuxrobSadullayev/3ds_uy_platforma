import { z } from 'zod'

/** Listing media kinds (property_media.kind). Server limits are UPLOAD_RULES in lib/services/storage. */
export const MEDIA_KINDS = ['image', 'video', 'model3d', 'panorama', 'floorplan'] as const
export type MediaKind = (typeof MEDIA_KINDS)[number]

export const MAX_MEDIA_PER_PROPERTY = 60

/** Client-side hints only (accept attribute, early size check); the server re-validates everything. */
export const MEDIA_CLIENT_RULES: Record<MediaKind, { accept: string; maxMb: number; ext: Record<string, string> }> = {
  image: { accept: '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp', maxMb: 20, ext: { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } },
  video: { accept: '.mp4,video/mp4', maxMb: 500, ext: { mp4: 'video/mp4' } },
  model3d: { accept: '.glb,.gltf', maxMb: 200, ext: { glb: 'model/gltf-binary', gltf: 'model/gltf+json' } },
  panorama: { accept: '.jpg,.jpeg,.mp4,image/jpeg,video/mp4', maxMb: 500, ext: { jpg: 'image/jpeg', jpeg: 'image/jpeg', mp4: 'video/mp4' } },
  floorplan: { accept: '.png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml', maxMb: 20, ext: { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', svg: 'image/svg+xml' } },
}

/**
 * MIME type to declare for a file: decided by extension within the kind's allowed types,
 * because browsers report '' or 'application/octet-stream' for .glb/.gltf. null = not allowed.
 */
export function mimeForFile(kind: MediaKind, fileName: string): string | null {
  const ext = fileName.toLowerCase().split('.').pop() ?? ''
  return MEDIA_CLIENT_RULES[kind].ext[ext] ?? null
}

export const annotationSchema = z.object({
  label: z.string().trim().min(1).max(60),
  note: z
    .string()
    .trim()
    .max(300)
    .optional()
    .transform((v) => (v ? v : undefined)),
  x: z.number().finite().min(-10_000).max(10_000),
  y: z.number().finite().min(-10_000).max(10_000),
  z: z.number().finite().min(-10_000).max(10_000),
})

export const annotationsSchema = z.array(annotationSchema).max(50)
export type Annotation = { label: string; x: number; y: number; z: number; note?: string }

/** New order after moving `id` one place up or down; unchanged when at the edge or unknown. */
export function moveItem(ids: readonly string[], id: string, dir: 'up' | 'down'): string[] {
  const out = [...ids]
  const i = out.indexOf(id)
  const j = dir === 'up' ? i - 1 : i + 1
  if (i < 0 || j < 0 || j >= out.length) return out
  ;[out[i], out[j]] = [out[j] as string, out[i] as string]
  return out
}

/** New order with `id` first (the cover); the rest keep their relative order. */
export function makeCover(ids: readonly string[], id: string): string[] {
  return ids.includes(id) ? [id, ...ids.filter((x) => x !== id)] : [...ids]
}

/** Media row as sent to the cabinet UI. */
export type MediaItem = {
  id: string
  kind: MediaKind
  url: string
  mimeType: string
  sizeBytes: number
  sortOrder: number
  annotations: Annotation[] | null
}
