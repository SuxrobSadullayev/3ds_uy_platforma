import 'server-only'
import { mkdir, open, rename, stat, unlink } from 'node:fs/promises'
import path from 'node:path'
import { GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { env } from '@/lib/env'
import { sniffMatches } from '@/lib/services/storage'
import { UPLOAD_URL_TTL_SECONDS } from './token'

/**
 * Direct-to-storage upload primitives (presigned PUT, HEAD, ranged read, streamed local write).
 * lib/services/storage keeps its S3 client private, so this module holds its own with the same config.
 */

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

export const isS3 = () => env().STORAGE_DRIVER === 's3'

// Same root as lib/services/storage (local driver).
const LOCAL_ROOT = path.resolve(process.cwd(), 'uploads')
function localPath(key: string): string {
  const p = path.resolve(LOCAL_ROOT, key)
  if (!p.startsWith(LOCAL_ROOT + path.sep)) throw new Error('Invalid storage key')
  return p
}

/** Presigned S3 PUT bound to the exact content type and length. */
export async function presignPut(key: string, mime: string, size: number): Promise<string> {
  return getSignedUrl(client(), new PutObjectCommand({ Bucket: env().S3_BUCKET, Key: key, ContentType: mime, ContentLength: size }), {
    expiresIn: UPLOAD_URL_TTL_SECONDS,
    signableHeaders: new Set(['content-type', 'content-length']),
  })
}

/** Size of a stored object, or null when it does not exist. */
export async function objectSize(key: string): Promise<number | null> {
  if (isS3()) {
    try {
      const head = await client().send(new HeadObjectCommand({ Bucket: env().S3_BUCKET, Key: key }))
      return head.ContentLength ?? null
    } catch (err) {
      const status = (err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode
      if (status === 404 || status === 403) return null
      throw err
    }
  }
  try {
    const s = await stat(localPath(key))
    return s.isFile() ? s.size : null
  } catch {
    return null
  }
}

/** First `n` bytes of an object (ranged GET on S3) for magic-byte checks. */
export async function readHead(key: string, n = 16): Promise<Uint8Array> {
  if (isS3()) {
    const res = await client().send(new GetObjectCommand({ Bucket: env().S3_BUCKET, Key: key, Range: `bytes=0-${n - 1}` }))
    return res.Body ? await res.Body.transformToByteArray() : new Uint8Array()
  }
  const fh = await open(localPath(key), 'r')
  try {
    const buf = Buffer.alloc(n)
    const { bytesRead } = await fh.read(buf, 0, n, 0)
    return new Uint8Array(buf.subarray(0, bytesRead))
  } finally {
    await fh.close()
  }
}

export class UploadStreamError extends Error {
  constructor(public readonly code: 'too_large' | 'size_mismatch' | 'bad_signature' | 'exists') {
    super(code)
  }
}

const SNIFF_BYTES = 16

/**
 * Streams a request body to local storage. Aborts as soon as more than `expectedSize` bytes
 * arrive or the first bytes do not match `mime`; nothing is left behind on failure.
 */
export async function writeLocalStream(key: string, body: ReadableStream<Uint8Array>, mime: string, expectedSize: number): Promise<void> {
  const final = localPath(key)
  if (await objectSize(key) !== null) throw new UploadStreamError('exists')
  const part = `${final}.part`
  await mkdir(path.dirname(final), { recursive: true })
  const fh = await open(part, 'wx').catch((err: NodeJS.ErrnoException) => {
    throw err.code === 'EEXIST' ? new UploadStreamError('exists') : err
  })
  const write = async (chunk: Uint8Array) => {
    let off = 0
    while (off < chunk.byteLength) off += (await fh.write(chunk, off)).bytesWritten
  }
  const reader = body.getReader()
  let received = 0
  let head: Uint8Array | null = new Uint8Array(0)
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      received += value.byteLength
      if (received > expectedSize) throw new UploadStreamError('too_large')
      if (head) {
        // Hold back data until enough bytes arrived to check the file signature.
        const merged: Uint8Array = new Uint8Array(head.byteLength + value.byteLength)
        merged.set(head)
        merged.set(value, head.byteLength)
        if (merged.byteLength < SNIFF_BYTES) {
          head = merged
          continue
        }
        if (!sniffMatches(mime, merged)) throw new UploadStreamError('bad_signature')
        head = null
        await write(merged)
      } else {
        await write(value)
      }
    }
    if (head && head.byteLength > 0) {
      if (!sniffMatches(mime, head)) throw new UploadStreamError('bad_signature')
      await write(head)
    }
    if (received !== expectedSize) throw new UploadStreamError('size_mismatch')
    await fh.close()
    await rename(part, final)
  } catch (err) {
    await reader.cancel().catch(() => undefined)
    await fh.close().catch(() => undefined)
    await unlink(part).catch(() => undefined)
    throw err
  }
}
