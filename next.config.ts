import type { NextConfig } from 'next'

const isDev = process.env.NODE_ENV !== 'production'

// Strict CSP. 'unsafe-inline' for styles is needed by React style props and three.js;
// scripts allow inline only for Next's bootstrap and the theme script.
const csp = [
  "default-src 'self'",
  // wasm-unsafe-eval: Draco-compressed .glb decoding
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "font-src 'self' data:",
  // E-IMZO desktop agent listens on a local websocket
  "connect-src 'self' blob: https: wss://127.0.0.1:64443",
  "frame-src 'self' https://my.matterport.com https://*.cloudpano.com https://yandex.uz https://yandex.ru https://www.google.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://checkout.paycom.uz https://my.click.uz",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ['upgrade-insecure-requests']),
].join('; ')

const config: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  reactStrictMode: true,
  images: { remotePatterns: [{ protocol: 'https', hostname: '**' }] },
  experimental: { serverActions: { bodySizeLimit: '25mb' } },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(self), payment=()' },
        ],
      },
    ]
  },
}

export default config
