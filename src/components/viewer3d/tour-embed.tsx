import { isAllowedTourUrl } from '@/lib/catalog/pricing'

/** Matterport / CloudPano virtual tour in a sandboxed iframe. Renders nothing for non-allowlisted URLs. */
export function TourEmbed({ url, title }: { url: string | null; title: string }) {
  if (!isAllowedTourUrl(url)) return null
  return (
    <div className="relative aspect-video overflow-hidden rounded-card border border-border bg-black">
      <iframe
        src={url}
        title={title}
        className="absolute inset-0 size-full"
        sandbox="allow-scripts allow-same-origin allow-popups allow-presentation"
        allow="fullscreen; xr-spatial-tracking; gyroscope; accelerometer"
        allowFullScreen
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </div>
  )
}
