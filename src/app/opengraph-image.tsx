import { ImageResponse } from 'next/og'

export const alt = "3D MULK — O'zbekistonning 3D ko'chmas mulk platformasi"
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

/** Default social preview for every page that does not define its own. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 72,
          background: 'linear-gradient(135deg, #172554 0%, #1d4ed8 55%, #047857 100%)',
          color: '#ffffff',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
          <div
            style={{
              width: 96,
              height: 96,
              borderRadius: 24,
              background: 'rgba(255,255,255,0.15)',
              border: '2px solid rgba(255,255,255,0.35)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 44,
              fontWeight: 800,
            }}
          >
            3D
          </div>
          <div style={{ fontSize: 64, fontWeight: 800, letterSpacing: -1 }}>3D MULK</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ fontSize: 56, fontWeight: 700, lineHeight: 1.15, maxWidth: 1000 }}>
            Ko&apos;chmas mulkni 3D da ko&apos;ring
          </div>
          <div style={{ fontSize: 30, opacity: 0.85, maxWidth: 1000 }}>
            Sotuv · Ijara · E-auktsion · Rent-to-Own · Ipoteka · AI narx baholash
          </div>
        </div>
        <div style={{ fontSize: 26, opacity: 0.75 }}>O&apos;zbekiston Respublikasi</div>
      </div>
    ),
    size,
  )
}
