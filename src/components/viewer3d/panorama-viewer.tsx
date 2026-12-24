'use client'

import { OrbitControls, useTexture } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type KeyboardEvent } from 'react'
import { DoubleSide, PerspectiveCamera, SRGBColorSpace, VideoTexture, type Texture } from 'three'
import { useI18n } from '@/lib/i18n/client'
import { useFullscreen } from './use-fullscreen'
import { ViewerError, ViewerErrorBoundary } from './viewer-error-boundary'
import { LoadedSignal, ViewerLoader } from './viewer-loader'
import { ViewerToolbar } from './viewer-toolbar'

const DEFAULT_FOV = 75
const MIN_FOV = 30
const MAX_FOV = 100
const KEY_STEP = 0.12

function Sphere({ map }: { map: Texture }) {
  return (
    // inverted x-scale shows the equirectangular image from the inside without mirroring
    <mesh scale={[-1, 1, 1]}>
      <sphereGeometry args={[500, 64, 40]} />
      <meshBasicMaterial map={map} side={DoubleSide} toneMapped={false} />
    </mesh>
  )
}

function ImagePanorama({ src }: { src: string }) {
  const texture = useTexture(src, (tex) => {
    tex.colorSpace = SRGBColorSpace
  })
  useEffect(() => {
    return () => {
      texture.dispose()
      useTexture.clear(src)
    }
  }, [texture, src])
  return <Sphere map={texture} />
}

function VideoPanorama({ src }: { src: string }) {
  const { video, texture } = useMemo(() => {
    const v = document.createElement('video')
    Object.assign(v, { src, crossOrigin: 'anonymous', muted: true, loop: true, playsInline: true })
    const tex = new VideoTexture(v)
    tex.colorSpace = SRGBColorSpace
    return { video: v, texture: tex }
  }, [src])
  useEffect(() => {
    void video.play().catch(() => undefined)
    return () => {
      video.pause()
      video.removeAttribute('src')
      video.load()
      texture.dispose()
    }
  }, [video, texture])
  return <Sphere map={texture} />
}

/** 360° equirectangular photo/video viewer: drag or swipe to look around, FOV zoom, arrows, fullscreen. */
export default function PanoramaViewer({ src, mimeType, title }: { src: string; mimeType: string; title: string }) {
  const { t } = useI18n()
  const { ref: fsRef, active: fsActive, supported: fsSupported, toggle: fsToggle } = useFullscreen<HTMLDivElement>()
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const [loadError, setLoadError] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const markLoaded = useCallback(() => setLoaded(true), [])

  const setFov = useCallback((next: (fov: number) => number) => {
    const cam = controls.current?.object
    if (!(cam instanceof PerspectiveCamera)) return
    cam.fov = Math.min(MAX_FOV, Math.max(MIN_FOV, next(cam.fov)))
    cam.updateProjectionMatrix()
  }, [])

  const reset = useCallback(() => {
    const c = controls.current
    if (!c) return
    c.setAzimuthalAngle(0)
    c.setPolarAngle(Math.PI / 2)
    setFov(() => DEFAULT_FOV)
    c.update()
  }, [setFov])

  // wheel zoom changes FOV (OrbitControls zoom would move the camera out of the sphere)
  useEffect(() => {
    const el = fsRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      setFov((f) => f + Math.sign(e.deltaY) * 4)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [fsRef, setFov])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const c = controls.current
    if (!c) return
    const actions: Record<string, () => void> = {
      ArrowLeft: () => c.setAzimuthalAngle(c.getAzimuthalAngle() + KEY_STEP),
      ArrowRight: () => c.setAzimuthalAngle(c.getAzimuthalAngle() - KEY_STEP),
      ArrowUp: () => c.setPolarAngle(c.getPolarAngle() - KEY_STEP),
      ArrowDown: () => c.setPolarAngle(c.getPolarAngle() + KEY_STEP),
      '+': () => setFov((f) => f - 5),
      '=': () => setFov((f) => f - 5),
      '-': () => setFov((f) => f + 5),
    }
    const run = actions[e.key]
    if (!run) return
    e.preventDefault()
    run()
    c.update()
  }

  return (
    <section aria-label={`${t.property.viewer.panorama}: ${title}`} className="relative">
      <div
        ref={fsRef}
        tabIndex={0}
        onKeyDown={onKeyDown}
        aria-describedby="panorama-hint"
        className="relative h-[60vh] min-h-80 cursor-grab overflow-hidden rounded-card border border-border bg-black active:cursor-grabbing"
      >
        {loadError ? <ViewerError message={t.property.viewer.error} /> : loaded ? null : <ViewerLoader />}
        <ViewerErrorBoundary message={t.property.viewer.error}>
          <Canvas camera={{ position: [0, 0, 0.1], fov: DEFAULT_FOV, near: 0.1, far: 1100 }} dpr={[1, 2]} style={{ touchAction: 'none' }}>
            <ViewerErrorBoundary onError={() => setLoadError(true)}>
              <Suspense fallback={null}>
                {mimeType.startsWith('video/') ? <VideoPanorama src={src} /> : <ImagePanorama src={src} />}
                <LoadedSignal onLoaded={markLoaded} />
              </Suspense>
            </ViewerErrorBoundary>
            <OrbitControls ref={controls} makeDefault enableZoom={false} enablePan={false} enableDamping rotateSpeed={-0.35} target={[0, 0, 0]} />
          </Canvas>
          <ViewerToolbar onZoomIn={() => setFov((f) => f - 10)} onZoomOut={() => setFov((f) => f + 10)} onReset={reset} fullscreen={{ active: fsActive, supported: fsSupported, toggle: fsToggle }} />
        </ViewerErrorBoundary>
      </div>
      <p id="panorama-hint" className="mt-2 text-xs text-muted">
        {t.property.viewer.hint360}
      </p>
    </section>
  )
}
