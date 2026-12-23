import { NextResponse, type NextRequest } from 'next/server'
import { unsign } from '@/lib/crypto'
import { env } from '@/lib/env'
import { readLocalObject } from '@/lib/services/storage'

const TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  mp4: 'video/mp4',
  glb: 'model/gltf-binary',
  gltf: 'model/gltf+json',
  pdf: 'application/pdf',
}

/** Serves files for STORAGE_DRIVER=local. Private prefixes require a valid, unexpired signature. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ key: string[] }> }) {
  if (env().STORAGE_DRIVER !== 'local') return new NextResponse(null, { status: 404 })
  const key = (await params).key.join('/')
  if (!/^(media|kyc|chat|docs)\/[\w/.-]+$/.test(key) || key.includes('..')) return new NextResponse(null, { status: 400 })

  if (!key.startsWith('media/')) {
    const sig = req.nextUrl.searchParams.get('sig')
    const value = sig ? unsign(sig) : null
    const [signedKey, exp] = value?.split('|') ?? []
    if (signedKey !== key || !exp || Number(exp) < Date.now() / 1000) return new NextResponse(null, { status: 403 })
  }
  try {
    const body = await readLocalObject(key)
    const ext = key.split('.').pop() ?? ''
    return new NextResponse(new Uint8Array(body), {
      headers: {
        'Content-Type': TYPES[ext] ?? 'application/octet-stream',
        'Cache-Control': key.startsWith('media/') ? 'public, max-age=31536000, immutable' : 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        // SVGs can carry scripts; never render them as a document.
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      },
    })
  } catch {
    return new NextResponse(null, { status: 404 })
  }
}
