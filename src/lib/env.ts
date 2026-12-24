import 'server-only'
import { z } from 'zod'

const optional = z
  .string()
  .optional()
  .transform((v) => (v ? v : undefined))

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().url(),
  APP_URL: z.string().url().default('http://localhost:3000'),
  AUTH_SECRET: z.string().min(32, 'AUTH_SECRET must be at least 32 characters'),
  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  S3_ENDPOINT: optional,
  S3_REGION: z.string().default('us-east-1'),
  S3_BUCKET: optional,
  S3_ACCESS_KEY_ID: optional,
  S3_SECRET_ACCESS_KEY: optional,
  S3_PUBLIC_URL: optional,
  ESKIZ_EMAIL: optional,
  ESKIZ_PASSWORD: optional,
  RESEND_API_KEY: optional,
  EMAIL_FROM: optional,
  GOOGLE_GENERATIVE_AI_API_KEY: optional,
  PAYME_MERCHANT_ID: optional,
  PAYME_SECRET_KEY: optional,
  CLICK_SERVICE_ID: optional,
  CLICK_MERCHANT_ID: optional,
  CLICK_SECRET_KEY: optional,
  EIMZO_SERVER_URL: optional,
  EIMZO_API_KEY: optional,
})

export type Env = z.infer<typeof schema>

let cached: Env | undefined

/** Validated server environment. Throws on first access if misconfigured. */
export function env(): Env {
  if (cached) return cached
  const parsed = schema.safeParse(process.env)
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
    throw new Error(`Invalid environment: ${issues}`)
  }
  if (parsed.data.NODE_ENV === 'production' && parsed.data.STORAGE_DRIVER === 's3') {
    for (const key of ['S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'] as const) {
      if (!parsed.data[key]) throw new Error(`Invalid environment: ${key} is required for STORAGE_DRIVER=s3`)
    }
  }
  cached = parsed.data
  return cached
}
