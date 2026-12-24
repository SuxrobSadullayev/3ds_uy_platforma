'use client'

import { ContactShadows, Environment, Html, Lightformer, OrbitControls, useGLTF } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react'
import { Box3, Mesh, Texture, Vector3, type Material, type Object3D } from 'three'
import { useI18n } from '@/lib/i18n/client'
import { useFullscreen } from './use-fullscreen'
import { LoadedSignal, ViewerLoader } from './viewer-loader'
import { ViewerError, ViewerErrorBoundary } from './viewer-error-boundary'
import { ViewerToolbar } from './viewer-toolbar'

export type Annotation = { label: string; x: number; y: number; z: number; note?: string }

/** Models are normalized so their largest side is this many units, whatever the source scale. */
const TARGET_SIZE = 4
const CAMERA_START: [number, number, number] = [5, 3.5, 6]
const TARGET_START: [number, number, number] = [0, 1, 0]
const MIN_DISTANCE = 1.5
const MAX_DISTANCE = 18

function disposeObject(root: Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return
    o.geometry.dispose()
    const materials: Material[] = Array.isArray(o.material) ? o.material : [o.material]
    for (const mat of materials) {
      for (const value of Object.values(mat)) if (value instanceof Texture) value.dispose()
      mat.dispose()
    }
  })
}

function Hotspot({ a, index }: { a: Annotation; index: number }) {
  const [open, setOpen] = useState(false)
  return (
    <Html position={[a.x, a.y, a.z]} center zIndexRange={[5, 0]}>
      <div className="flex flex-col items-center gap-1">
        <button
          type="button"
          aria-expanded={a.note ? open : undefined}
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-brand-600 py-1 pl-1 pr-2.5 text-xs font-medium text-white shadow ring-2 ring-white/80"
        >
          <span className="flex size-5 items-center justify-center rounded-full bg-white/25 font-bold">{index}</span>
          {a.label}
        </button>
        {open && a.note ? <p className="max-w-48 rounded-lg bg-surface/95 px-2 py-1 text-xs text-fg shadow">{a.note}</p> : null}
      </div>
    </Html>
  )
}

function Model({ url, annotations }: { url: string; annotations: Annotation[] }) {
  const { scene } = useGLTF(url)
  const { scale, offset } = useMemo(() => {
    const box = new Box3().setFromObject(scene)
    const size = box.getSize(new Vector3())
    const center = box.getCenter(new Vector3())
    const max = Math.max(size.x, size.y, size.z)
    return {
      scale: Number.isFinite(max) && max > 0 ? TARGET_SIZE / max : 1,
      offset: Number.isFinite(max) ? new Vector3(-center.x, -box.min.y, -center.z) : new Vector3(),
    }
  }, [scene])
  // free GPU memory and the loader cache when the viewer goes away
  useEffect(
    () => () => {
      disposeObject(scene)
      useGLTF.clear(url)
    },
    [scene, url],
  )
  return (
    <group scale={scale}>
      <group position={offset}>
        <primitive object={scene} />
        {annotations.map((a, i) => (
          <Hotspot key={`${i}-${a.label}`} a={a} index={i + 1} />
        ))}
      </group>
    </group>
  )
}

/** Interactive .glb/.gltf viewer (TZ 4.2): orbit, zoom, reset, fullscreen, environment light, shadows, annotations. */
export default function ModelViewer({ url, annotations = [], title }: { url: string; annotations?: Annotation[]; title: string }) {
  const { t } = useI18n()
  const { ref: fsRef, active: fsActive, supported: fsSupported, toggle: fsToggle } = useFullscreen<HTMLDivElement>()
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const [loadError, setLoadError] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const markLoaded = useCallback(() => setLoaded(true), [])
  // LOD: phones and weak CPUs get a lower pixel ratio and no shadows
  const [lowEnd] = useState(() => window.matchMedia('(max-width: 767px)').matches || (navigator.hardwareConcurrency ?? 8) <= 4)

  const dolly = useCallback((factor: number) => {
    const c = controls.current
    if (!c) return
    const offset = c.object.position.clone().sub(c.target)
    const len = Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, offset.length() * factor))
    c.object.position.copy(c.target).add(offset.setLength(len))
    c.update()
  }, [])

  const reset = useCallback(() => {
    const c = controls.current
    if (!c) return
    c.object.position.set(...CAMERA_START)
    c.target.set(...TARGET_START)
    c.update()
  }, [])

  return (
    <section aria-label={`${t.property.viewer.model3d}: ${title}`} className="relative">
      <div ref={fsRef} className="relative h-[60vh] min-h-80 overflow-hidden rounded-card border border-border bg-gradient-to-b from-surface-2 to-surface">
        {loadError ? <ViewerError message={t.property.viewer.error} /> : loaded ? null : <ViewerLoader />}
        <ViewerErrorBoundary message={t.property.viewer.error}>
          <Canvas
            dpr={lowEnd ? [1, 1.5] : [1, 2]}
            camera={{ position: CAMERA_START, fov: 45, near: 0.05, far: 200 }}
            gl={{ antialias: !lowEnd, powerPreference: lowEnd ? 'low-power' : 'high-performance' }}
            style={{ touchAction: 'none' }}
          >
            <ambientLight intensity={0.35} />
            <Environment resolution={lowEnd ? 64 : 256} frames={1}>
              <Lightformer intensity={2} position={[0, 5, -9]} scale={[10, 10, 1]} />
              <Lightformer intensity={1} rotation-y={Math.PI / 2} position={[-5, 1, -1]} scale={[10, 2, 1]} />
              <Lightformer intensity={1} rotation-y={-Math.PI / 2} position={[10, 1, 0]} scale={[20, 2, 1]} />
              <Lightformer form="ring" intensity={2} rotation-x={Math.PI / 2} position={[0, 6, 0]} scale={8} />
            </Environment>
            <ViewerErrorBoundary onError={() => setLoadError(true)}>
              <Suspense fallback={null}>
                <Model url={url} annotations={annotations} />
                <LoadedSignal onLoaded={markLoaded} />
              </Suspense>
            </ViewerErrorBoundary>
            {lowEnd ? null : <ContactShadows position={[0, 0.001, 0]} opacity={0.45} scale={TARGET_SIZE * 3} blur={2.5} far={TARGET_SIZE} />}
            <OrbitControls
              ref={controls}
              makeDefault
              enableDamping
              target={TARGET_START}
              minDistance={MIN_DISTANCE}
              maxDistance={MAX_DISTANCE}
              maxPolarAngle={Math.PI / 2 - 0.02}
            />
          </Canvas>
          <ViewerToolbar onZoomIn={() => dolly(0.8)} onZoomOut={() => dolly(1.25)} onReset={reset} fullscreen={{ active: fsActive, supported: fsSupported, toggle: fsToggle }} />
        </ViewerErrorBoundary>
      </div>
      <p className="mt-2 text-xs text-muted">{t.property.viewer.hint3d}</p>
    </section>
  )
}
