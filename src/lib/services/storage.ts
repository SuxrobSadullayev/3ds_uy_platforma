import 'server-only'
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { randomToken, sign } from '@/lib/crypto'
import { env } from '@/lib/env'

/** Upload limits from TZ 3.1 / 4.1 */
export const UPLOAD_RULES = {
  image: { maxBytes: 20 * 1024 * 1024, mime: ['image/jpeg', 'image/png', 'image/webp'] },
  video: { maxBytes: 500 * 1024 * 1024, mime: ['video/mp4'] },
  model3d: { maxBytes: 200 * 1024 * 1024, mime: ['model/gltf-binary', 'model/gltf+json', 'application/octet-stream'] },
  panorama: { maxBytes: 500 * 1024 * 1024, mime: ['image/jpeg', 'video/mp4'] },
  floorplan: { maxBytes: 20 * 1024 * 1024, mime: ['image/png', 'image/jpeg', 'image/svg+xml'] },
  document: { maxBytes: 20 * 1024 * 1024, mime: ['application/pdf', 'image/jpeg', 'image/png'] },
} as const

export type UploadKind = keyof typeof UPLOAD_RULES

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'video/mp4': 'mp4',
  'model/gltf-binary': 'glb',
  'model/gltf+json': 'gltf',
  'application/octet-stream': 'glb',
  'application/pdf': 'pdf',
}

/** Server-generated object key; user input never becomes part of a path. */
export function newStorageKey(prefix: 'media' | 'kyc' | 'chat' | 'docs', mime: string): string {
  const ext = EXT_BY_MIME[mime] ?? 'bin'
  const d = new Date()
  return `${prefix}/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${randomToken(16)}.${ext}`
}

export function validateUpload(kind: UploadKind, mime: string, size: number): string | null {
  const rule = UPLOAD_RULES[kind]
  if (!(rule.mime as readonly string[]).includes(mime)) return "Fayl turi qo'llab-quvvatlanmaydi"
  // SVG can carry scripts; only the local driver serves it with a sandbox CSP, S3/CDN URLs cannot.
  if (mime === 'image/svg+xml' && env().STORAGE_DRIVER === 's3') return 'SVG rejalarni PNG yoki JPEG formatida yuklang'
  if (size <= 0) return "Fayl bo'sh"
  if (size > rule.maxBytes) return `Fayl hajmi ${Math.round(rule.maxBytes / 1024 / 1024)} MB dan oshmasin`
  return null
}

/** Checks file signature (magic bytes) so a renamed file cannot pass as an image or model. */
export function sniffMatches(mime: string, head: Uint8Array): boolean {
  const starts = (...bytes: number[]) => bytes.every((b, i) => head[i] === b)
  const ascii = (s: string, offset = 0) => [...s].every((c, i) => head[offset + i] === c.charCodeAt(0))
  switch (mime) {
    case 'image/jpeg':
      return starts(0xff, 0xd8, 0xff)
    case 'image/png':
      return starts(0x89, 0x50, 0x4e, 0x47)
    case 'image/webp':
      return ascii('RIFF') && ascii('WEBP', 8)
    case 'video/mp4':
      return ascii('ftyp', 4)
    case 'model/gltf-binary':
    case 'application/octet-stream':
      return ascii('glTF')
    case 'application/pdf':
      return ascii('%PDF')
    case 'model/gltf+json':
    case 'image/svg+xml':
      return head[0] === 0x7b || head[0] === 0x3c || head[0] === 0xef || head[0] === 0x20
    default:
      return false
  }
}

let s3: S3Client | undefined
function client(): S3Client {
  const e = env()
  s3 ??= new S3Client({
    region: e.S3_REGION,
    endpoint: e.S3_ENDPOINT,
    forcePathStyle: Boolean(e.S3_ENDPOINT),
    credentials: { accessKeyId: e.S3_ACCESS_KEY_ID ?? '', secretAccessKey: e.S3_SECRET_ACCESS_KEY ?? '' },
  })
  return s3
}

const LOCAL_ROOT = path.resolve(process.cwd(), 'uploads')
function localPath(key: string): string {
  const p = path.resolve(LOCAL_ROOT, key)
  if (!p.startsWith(LOCAL_ROOT + path.sep)) throw new Error('Invalid storage key')
  return p
}

export async function putObject(key: string, body: Uint8Array, mime: string): Promise<void> {
  if (env().STORAGE_DRIVER === 's3') {
    await client().send(new PutObjectCommand({ Bucket: env().S3_BUCKET, Key: key, Body: body, ContentType: mime }))
    return
  }
  const p = localPath(key)
  await mkdir(path.dirname(p), { recursive: true })
  await writeFile(p, body)
}

export async function readLocalObject(key: string): Promise<Buffer> {
  return readFile(localPath(key))
}

export async function deleteObject(key: string): Promise<void> {
  if (env().STORAGE_DRIVER === 's3') {
    await client().send(new DeleteObjectCommand({ Bucket: env().S3_BUCKET, Key: key }))
    return
  }
  await unlink(localPath(key)).catch(() => undefined)
}

/**
 * URL a browser can load. Public media ("media/" prefix) uses S3_PUBLIC_URL/CDN when set;
 * private objects (KYC, chat, documents) get a short-lived signed URL.
 */
export async function objectUrl(key: string, opts: { private?: boolean } = {}): Promise<string> {
  const e = env()
  if (e.STORAGE_DRIVER === 's3') {
    if (!opts.private && e.S3_PUBLIC_URL) return `${e.S3_PUBLIC_URL.replace(/\/$/, '')}/${key}`
    return getSignedUrl(client(), new GetObjectCommand({ Bucket: e.S3_BUCKET, Key: key }), { expiresIn: 600 })
  }
  if (!opts.private) return `/api/files/${key}`
  const exp = Math.floor(Date.now() / 1000) + 600
  return `/api/files/${key}?sig=${encodeURIComponent(sign(`${key}|${exp}`))}`
}

/** Synchronous public URL for media keys (catalog cards etc.). */
export function publicMediaUrl(key: string): string {
  const e = env()
  if (key.startsWith('/')) return key // bundled static asset, e.g. seed images in /public
  if (e.STORAGE_DRIVER === 's3' && e.S3_PUBLIC_URL) return `${e.S3_PUBLIC_URL.replace(/\/$/, '')}/${key}`
  return `/api/files/${key}`
}
