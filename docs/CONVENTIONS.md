# 3D MULK — engineering conventions

Read this before writing code. The foundation (auth, DB, i18n, UI kit, storage, payments,
notifications) is done; modules build on it and must not re-invent it.

## Stack
- Next.js 16 App Router (React 19, Server Components, Server Actions), TypeScript strict
  (`noUncheckedIndexedAccess` on), Tailwind CSS v4, Drizzle ORM + PostgreSQL 17, zod 4.
- Path alias `@/*` → `src/*`. ESM everywhere.
- Next 16: `params`, `searchParams`, `cookies()`, `headers()` are **async** (await them).

## Layout of the code
| Path | What |
|---|---|
| `src/app/**` | Routes. Uzbek URL slugs (`/mulklar`, `/auktsion`, `/kompaniya` ...). |
| `src/components/ui/*` | Shared UI kit: `Button`, `ButtonLink`, `Input`, `Select`, `Textarea`, `Field`, `Checkbox`, `FormError`, `FormSuccess`, `Card`, `CardHeader`, `CardBody`, `Stat`, `EmptyState`, `PageHeader`, `Badge`, `Table/Th/Td`, `Dialog`, `SubmitButton`. Reuse them. |
| `src/components/layout/*` | Header, footer, `CabinetNav` (tab nav for role cabinets). |
| `src/components/<module>/*` | Module components. |
| `src/server/<module>/actions.ts` | `'use server'` actions of a module. |
| `src/server/<module>/queries.ts` | Read functions (`import 'server-only'`). |
| `src/server/<module>/jobs.ts` | Periodic jobs called by `/api/cron` (see below). |
| `src/lib/<module>/*.ts` | Pure logic (no DB, no Next) — unit tested in `tests/unit`. |
| `src/lib/db/schema.ts` | Core schema. **Do not edit.** New tables go in `src/lib/db/schema-<module>.ts` (import shared tables from `./schema`). Migrations are generated centrally — never run `drizzle-kit generate` yourself. |
| `src/lib/i18n/messages/{uz,ru,en}/<ns>.ts` | Your namespace's strings. uz is the source of truth; ru/en are typed `typeof uz` so shapes must match. Fill all three languages. |

## Data access
- `getDb()` from `@/lib/db`, tables via `schema.<table>` (`import { getDb, schema } from '@/lib/db'`).
- Use the Drizzle query builder (`select/insert/update/delete`, `eq`, `and`, `sql\`\``) — never string-concatenate SQL.
  `sql` template tags are parameterized and safe.
- Multi-step writes go in `getDb().transaction(async (tx) => ...)`; use `.for('update')` when a row's
  current value decides the write (bids, shares, payments).
- Money: whole so'm in `bigint` (`mode: 'number'`). Format with `formatMoney` / `formatMoneyShort` from `@/lib/format`.

## Auth & authorization
- Pages: `const user = await requirePageUser('company')` (from `@/lib/auth/rbac`) — redirects if signed
  out / wrong role. `super_admin` passes every role check.
- Actions / route handlers: `await requireUser('buyer', 'investor')` throws `AuthError`, which the
  action wrapper turns into an error result.
- Optional user: `getCurrentUser()` from `@/lib/auth/session`.
- **Always check ownership** in addition to role (e.g. a company may only edit its own properties:
  `where(and(eq(properties.id, id), eq(properties.ownerId, user.id)))`).
- Organization users (company/bank) may act only when their organization `status = 'active'`.

## Server actions
```ts
'use server'
import { z } from 'zod'
import { action, formAction, UserError } from '@/lib/action'

// For <form action> with useActionState(fn, null):
export const createThing = formAction(z.object({ title: z.string().min(3) }), async (input) => {
  const user = await requireUser('company')
  if (bad) throw new UserError("Foydalanuvchiga ko'rinadigan xabar")
  ...
  revalidatePath('/kompaniya')
  return { id }
})
// For programmatic calls from client components: action(schema, handler) → (input) => Promise<ActionResult>
```
- Validation helpers in `@/lib/validation/common.ts` (`uzPhone`, `moneyInput`, `intInput`, `numInput`,
  `checkbox`, `uuid`, `region`, `REGIONS`, `tin`).
- Write an audit entry for every important state change: `await audit({ actorId, action: 'property.approve', entityType: 'property', entityId }, tx)`.
- Rate-limit abuse-prone endpoints: `await rateLimit(key, limit, windowSeconds)` from `@/lib/rate-limit`.

## i18n
- Server: `const t = await getT()` (`@/lib/i18n/server`), `const locale = await getLocale()`.
- Client: `const { t, locale } = useI18n()` (`@/lib/i18n/client`).
- Interpolation: `fmt(t.x.y, { n: 3 })` from `@/lib/format` with `{n}` placeholders.
- Common strings exist in `t.common` (nav, roles, propertyTypes, dealTypes, actions, status, units, errors).
- No hard-coded user-visible strings in components — put them in your namespace (all 3 languages).
  Server-side error messages thrown via `UserError` may stay in Uzbek.

## Shared services
- Notifications: `notify(userIds, { kind, title, body, link, channels: ['sms','email'] }, tx?)` — `@/lib/services/notify`.
- Payments: `createPayment({ userId, purpose, referenceId, amount, provider, returnPath })` → `{ payment, checkoutUrl }`;
  `availableProviders()`; effects of a paid payment live in `src/server/payments/fulfillment.ts`.
  Provider `manual` is a test gateway (non-production only) served by `/tolov/test/[id]`.
- Storage: `@/lib/services/storage` (`newStorageKey`, `validateUpload`, `sniffMatches`, `putObject`, `objectUrl`, `publicMediaUrl`, `UPLOAD_RULES`).
- Platform settings (commission % etc.): `getSettings()` — `@/lib/services/settings`.
- Encryption of PII at rest: `encrypt` / `decrypt` — `@/lib/crypto`.

## Periodic jobs
`/api/cron` (protected by `CRON_SECRET`) calls these exports, each must be idempotent and safe to run every minute:
- `tickAuctions()` — `src/server/auctions/jobs.ts`
- `runWatchlist()` — `src/server/investor/jobs.ts`
- `markOverdueInstallments()` — `src/server/r2o/jobs.ts`
- `notifySavedSearches()` — `src/server/buyer/jobs.ts`

## UI rules
- Mobile-first, responsive; WCAG 2.1 AA: labels on every control (`Field`), visible focus, alt text,
  `aria-live` for async updates, color contrast via theme tokens (`text-muted`, `bg-surface`, `border-border`...).
- Dark mode works through the token classes — avoid raw `bg-white` / `text-black`.
- Brand colors: `brand-*` (blue), `accent-*` (green).
- Prefer Server Components; add `'use client'` only for interactivity.
- Lists need empty states; forms show field errors and a pending state (`SubmitButton`).

## Quality gates (run before you finish)
- `npx tsc --noEmit` — zero errors in your files.
- `npx eslint <your paths>` — clean.
- `npx vitest run tests/unit/<your tests>` — pure logic you add has unit tests.
- Do **not** run `npm install`, `next build`, `drizzle-kit generate`, or edit files owned by other modules.
  A dev server, if you need one: `PORT=<your port> npx next dev -p <your port>` and stop it when done.
