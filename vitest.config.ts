import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      'server-only': fileURLToPath(new URL('./tests/support/server-only.ts', import.meta.url)),
    },
  },
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    environment: 'node',
    env: { AUTH_SECRET: 'unit-test-secret-0123456789abcdefghijklmnop', DATABASE_URL: 'postgres://unused:unused@localhost:1/unused' },
    // Integration tests share one database; run files sequentially.
    fileParallelism: false,
  },
})
