import { z } from 'zod'
import { REGIONS } from '@/lib/validation/common'

/**
 * Listing (property) form schema shared by the wizard (client-side step validation) and the
 * save action (server-side). Error messages are keys of `t.company.errors`, translated by the UI.
 */

export const PROPERTY_TYPES = ['apartment', 'house', 'office', 'shop', 'warehouse', 'under_construction', 'state'] as const
export const DEAL_TYPES = ['sale', 'rent'] as const

export type ListingErrorCode =
  | 'required'
  | 'invalid'
  | 'titleLength'
  | 'descriptionLength'
  | 'districtLength'
  | 'addressLength'
  | 'areaRange'
  | 'roomsRange'
  | 'floorRange'
  | 'totalFloorsRange'
  | 'floorAboveTotal'
  | 'yearRange'
  | 'cadastral'
  | 'priceRange'
  | 'installmentRange'
  | 'mortgageSaleOnly'
  | 'discountRange'
  | 'discountUntilRequired'
  | 'discountUntilFuture'
  | 'discountPercentRequired'
  | 'percentRange'
  | 'stageLength'
  | 'httpsUrl'
  | 'tourHost'
  | 'coordsPair'
  | 'latRange'
  | 'lngRange'
  | 'r2oSaleOnly'
  | 'r2oMonthlyRequired'
  | 'r2oMinMonthsRange'
  | 'r2oPriceLockRequired'
  | 'r2oPriceLockFuture'
  | 'r2oTermsLength'
  | 'r2oMonthlyTooHigh'
  | 'r2oTotalTooHigh'

const msg = (code: ListingErrorCode) => ({ error: code })

const empty = (v: unknown) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '')

/** Optional number from a form string: '' → undefined, '12,5' → 12.5 */
const optNumber = (min: number, max: number, code: ListingErrorCode, int = true) =>
  z.preprocess(
    (v) => (empty(v) ? undefined : typeof v === 'string' ? Number(v.replace(/\s/g, '').replace(',', '.')) : v),
    (int ? z.number(msg(code)).int(msg(code)) : z.number(msg(code))).min(min, msg(code)).max(max, msg(code)).optional(),
  )

const reqNumber = (min: number, max: number, code: ListingErrorCode, int = true) =>
  z.preprocess(
    (v) => (empty(v) ? undefined : typeof v === 'string' ? Number(v.replace(/\s/g, '').replace(',', '.')) : v),
    (int ? z.number(msg(code)).int(msg(code)) : z.number(msg(code))).min(min, msg(code)).max(max, msg(code)),
  )

const optText = (max: number, code: ListingErrorCode, min = 0) =>
  z.preprocess(
    (v) => (empty(v) ? undefined : typeof v === 'string' ? v.trim() : v),
    z.string(msg(code)).min(min, msg(code)).max(max, msg(code)).optional(),
  )

const reqText = (min: number, max: number, code: ListingErrorCode) =>
  z.preprocess((v) => (typeof v === 'string' ? v.trim() : v), z.string(msg('required')).min(min, msg(code)).max(max, msg(code)))

/** 'YYYY-MM-DD' from <input type="date"> */
const optDate = z.preprocess(
  (v) => (empty(v) ? undefined : v),
  z.string(msg('invalid')).regex(/^\d{4}-\d{2}-\d{2}$/, msg('invalid')).optional(),
)

const bool = z.preprocess((v) => v === true || v === 'on' || v === 'true', z.boolean())

const httpsUrl = z.preprocess(
  (v) => (empty(v) ? undefined : typeof v === 'string' ? v.trim() : v),
  z
    .string(msg('httpsUrl'))
    .max(500, msg('httpsUrl'))
    .refine((s) => {
      try {
        return new URL(s).protocol === 'https:'
      } catch {
        return false
      }
    }, msg('httpsUrl'))
    .optional(),
)

/** 360° tours are embedded in an iframe; the site CSP only allows these hosts (next.config.ts frame-src). */
export function isAllowedTourHost(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase()
    return host === 'my.matterport.com' || host === 'cloudpano.com' || host.endsWith('.cloudpano.com')
  } catch {
    return false
  }
}

/** End of the given calendar day in Tashkent (UTC+5, no DST) as epoch ms. */
export function endOfDayTashkent(isoDate: string): number {
  return Date.parse(`${isoDate}T23:59:59.999+05:00`)
}

const CURRENT_YEAR = new Date().getUTCFullYear()

export const listingFields = z.object({
  // basics
  type: z.enum(PROPERTY_TYPES, msg('required')),
  dealType: z.enum(DEAL_TYPES, msg('required')),
  title: reqText(5, 150, 'titleLength'),
  description: reqText(20, 5000, 'descriptionLength'),
  // location
  region: z.enum(REGIONS, msg('required')),
  district: reqText(2, 100, 'districtLength'),
  address: reqText(3, 300, 'addressLength'),
  lat: optNumber(-90, 90, 'latRange', false),
  lng: optNumber(-180, 180, 'lngRange', false),
  // parameters
  areaM2: reqNumber(5, 100_000, 'areaRange', false),
  rooms: reqNumber(0, 50, 'roomsRange'),
  floor: optNumber(-5, 200, 'floorRange'),
  totalFloors: optNumber(1, 200, 'totalFloorsRange'),
  yearBuilt: optNumber(1900, CURRENT_YEAR + 10, 'yearRange'),
  cadastralNumber: z.preprocess(
    (v) => (empty(v) ? undefined : typeof v === 'string' ? v.trim() : v),
    z.string(msg('cadastral')).regex(/^\d[\d:/-]{4,38}\d$/, msg('cadastral')).optional(),
  ),
  // pricing
  price: reqNumber(1, 1e13, 'priceRange'),
  mortgageAvailable: bool,
  installmentMonths: optNumber(1, 360, 'installmentRange'),
  discountPercent: optNumber(1, 90, 'discountRange'),
  discountUntil: optDate,
  // construction tracking (under_construction only)
  constructionStage: optText(100, 'stageLength', 2),
  constructionPercent: optNumber(0, 100, 'percentRange'),
  constructionCameraUrl: httpsUrl,
  // rent-to-own
  r2oEnabled: bool,
  r2oMonthlyPayment: optNumber(1, 1e12, 'r2oMonthlyRequired'),
  r2oMinMonths: optNumber(6, 360, 'r2oMinMonthsRange'),
  r2oPriceLockUntil: optDate,
  r2oBuybackTerms: optText(3000, 'r2oTermsLength', 20),
  // media
  tour360Url: httpsUrl,
})

type Ctx = z.core.$RefinementCtx<z.output<typeof listingFields>>

function crossChecks(v: z.output<typeof listingFields>, ctx: Ctx, now: number): void {
  const issue = (path: string, code: ListingErrorCode) => ctx.addIssue({ code: 'custom', path: [path], message: code })

  if ((v.lat === undefined) !== (v.lng === undefined)) issue(v.lat === undefined ? 'lat' : 'lng', 'coordsPair')

  if (v.floor !== undefined && v.totalFloors !== undefined && v.floor > v.totalFloors) issue('floor', 'floorAboveTotal')

  if (v.dealType === 'rent' && v.mortgageAvailable) issue('mortgageAvailable', 'mortgageSaleOnly')

  if (v.discountPercent !== undefined) {
    if (!v.discountUntil) issue('discountUntil', 'discountUntilRequired')
    else if (endOfDayTashkent(v.discountUntil) <= now) issue('discountUntil', 'discountUntilFuture')
  } else if (v.discountUntil) issue('discountPercent', 'discountPercentRequired')

  if (v.tour360Url && !isAllowedTourHost(v.tour360Url)) issue('tour360Url', 'tourHost')

  if (v.r2oEnabled) {
    if (v.dealType !== 'sale') issue('r2oEnabled', 'r2oSaleOnly')
    if (v.r2oMonthlyPayment === undefined) issue('r2oMonthlyPayment', 'r2oMonthlyRequired')
    if (v.r2oMinMonths === undefined) issue('r2oMinMonths', 'r2oMinMonthsRange')
    if (!v.r2oPriceLockUntil) issue('r2oPriceLockUntil', 'r2oPriceLockRequired')
    else if (endOfDayTashkent(v.r2oPriceLockUntil) <= now) issue('r2oPriceLockUntil', 'r2oPriceLockFuture')
    if (!v.r2oBuybackTerms) issue('r2oBuybackTerms', 'r2oTermsLength')
    if (v.r2oMonthlyPayment !== undefined) {
      if (v.r2oMonthlyPayment >= v.price) issue('r2oMonthlyPayment', 'r2oMonthlyTooHigh')
      // Paying the minimum term must not cost more than buying outright.
      else if (v.r2oMinMonths !== undefined && v.r2oMonthlyPayment * v.r2oMinMonths > v.price) issue('r2oMinMonths', 'r2oTotalTooHigh')
    }
  }
}

/** Full listing schema. `now` is injectable for tests. */
export function makeListingSchema(now: () => number = Date.now) {
  // `when`: run cross-field checks even if some fields are invalid, so each wizard step sees its own
  // cross-field errors (e.g. floor > totalFloors) before the later steps are filled in.
  return listingFields.superRefine((v, ctx) => crossChecks(v, ctx, now()), { when: () => true })
}

export const listingSchema = makeListingSchema()

export type ListingInput = z.input<typeof listingFields>
export type ListingData = z.output<typeof listingFields>
export type ListingField = keyof ListingData

/** Wizard steps and the fields each one edits (used to show only the current step's errors). */
export const WIZARD_STEPS = ['basics', 'location', 'parameters', 'pricing', 'construction', 'r2o', 'media', 'review'] as const
export type WizardStep = (typeof WIZARD_STEPS)[number]

export const STEP_FIELDS: Record<WizardStep, readonly ListingField[]> = {
  basics: ['type', 'dealType', 'title', 'description'],
  location: ['region', 'district', 'address', 'lat', 'lng'],
  parameters: ['areaM2', 'rooms', 'floor', 'totalFloors', 'yearBuilt', 'cadastralNumber'],
  pricing: ['price', 'mortgageAvailable', 'installmentMonths', 'discountPercent', 'discountUntil'],
  construction: ['constructionStage', 'constructionPercent', 'constructionCameraUrl'],
  r2o: ['r2oEnabled', 'r2oMonthlyPayment', 'r2oMinMonths', 'r2oPriceLockUntil', 'r2oBuybackTerms'],
  media: ['tour360Url'],
  review: [],
}

/** Steps shown for a given property type (construction tracking only for buildings under construction). */
export function visibleSteps(type: string | undefined): WizardStep[] {
  return WIZARD_STEPS.filter((s) => s !== 'construction' || type === 'under_construction')
}

export function stepOfField(field: string): WizardStep | undefined {
  return WIZARD_STEPS.find((s) => (STEP_FIELDS[s] as readonly string[]).includes(field))
}

/** Flattens zod issues into { field: errorCode } (first issue per field). */
export function fieldErrorsOf(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const i of error.issues) {
    const k = i.path.join('.')
    if (k && !out[k]) out[k] = i.message
  }
  return out
}

/**
 * Fields whose change sends an active listing back to moderation. Price, discounts, payment
 * options and construction progress are routine updates and stay live.
 */
export const CORE_FIELDS = [
  'type',
  'dealType',
  'title',
  'description',
  'region',
  'district',
  'address',
  'lat',
  'lng',
  'areaM2',
  'rooms',
  'floor',
  'totalFloors',
  'yearBuilt',
  'cadastralNumber',
  'constructionCameraUrl',
  'r2oEnabled',
  'r2oMonthlyPayment',
  'r2oMinMonths',
  'r2oPriceLockUntil',
  'r2oBuybackTerms',
  'tour360Url',
] as const satisfies readonly ListingField[]

export function changedCoreFields(before: Record<string, unknown>, after: Record<string, unknown>): string[] {
  const norm = (v: unknown) => (v === undefined || v === null || v === '' ? null : typeof v === 'number' ? Number(v) : v)
  return CORE_FIELDS.filter((f) => norm(before[f]) !== norm(after[f]))
}

/** Persisted column values for a validated listing; fields of hidden sections are cleared. */
export function toPropertyColumns(d: ListingData) {
  const construction = d.type === 'under_construction'
  const r2o = d.r2oEnabled
  return {
    type: d.type,
    dealType: d.dealType,
    title: d.title,
    description: d.description,
    region: d.region,
    district: d.district,
    address: d.address,
    lat: d.lat ?? null,
    lng: d.lng ?? null,
    areaM2: d.areaM2,
    rooms: d.rooms,
    floor: d.floor ?? null,
    totalFloors: d.totalFloors ?? null,
    yearBuilt: d.yearBuilt ?? null,
    cadastralNumber: d.cadastralNumber ?? null,
    price: d.price,
    mortgageAvailable: d.mortgageAvailable,
    installmentMonths: d.installmentMonths ?? null,
    discountPercent: d.discountPercent ?? null,
    discountUntil: d.discountPercent !== undefined && d.discountUntil ? new Date(endOfDayTashkent(d.discountUntil)) : null,
    constructionStage: construction ? (d.constructionStage ?? null) : null,
    constructionPercent: construction ? (d.constructionPercent ?? null) : null,
    constructionCameraUrl: construction ? (d.constructionCameraUrl ?? null) : null,
    r2oEnabled: r2o,
    r2oMonthlyPayment: r2o ? (d.r2oMonthlyPayment ?? null) : null,
    r2oMinMonths: r2o ? (d.r2oMinMonths ?? null) : null,
    r2oPriceLockUntil: r2o ? (d.r2oPriceLockUntil ?? null) : null,
    r2oBuybackTerms: r2o ? (d.r2oBuybackTerms ?? null) : null,
    tour360Url: d.tour360Url ?? null,
  }
}

export type PropertyColumns = ReturnType<typeof toPropertyColumns>

/** Raw wizard state: every field as the form control holds it. */
export type ListingFormValues = { [K in ListingField]: K extends 'mortgageAvailable' | 'r2oEnabled' ? boolean : string }

const TASHKENT_OFFSET_MS = 5 * 3600 * 1000
const str = (v: string | number | null | undefined) => (v === null || v === undefined ? '' : String(v))

export const EMPTY_LISTING: ListingFormValues = {
  type: 'apartment',
  dealType: 'sale',
  title: '',
  description: '',
  region: '',
  district: '',
  address: '',
  lat: '',
  lng: '',
  areaM2: '',
  rooms: '',
  floor: '',
  totalFloors: '',
  yearBuilt: '',
  cadastralNumber: '',
  price: '',
  mortgageAvailable: false,
  installmentMonths: '',
  discountPercent: '',
  discountUntil: '',
  constructionStage: '',
  constructionPercent: '',
  constructionCameraUrl: '',
  r2oEnabled: false,
  r2oMonthlyPayment: '',
  r2oMinMonths: '',
  r2oPriceLockUntil: '',
  r2oBuybackTerms: '',
  tour360Url: '',
}

type StoredProperty = { [K in Exclude<ListingField, 'discountUntil' | 'mortgageAvailable' | 'r2oEnabled'>]: string | number | null } & {
  discountUntil: Date | null
  mortgageAvailable: boolean
  r2oEnabled: boolean
}

/** Stored property → wizard values (dates as Tashkent calendar days). */
export function propertyToFormValues(p: StoredProperty): ListingFormValues {
  const out = { ...EMPTY_LISTING }
  for (const k of Object.keys(EMPTY_LISTING) as ListingField[]) {
    if (k === 'mortgageAvailable' || k === 'r2oEnabled') out[k] = p[k]
    else if (k === 'discountUntil') out[k] = p.discountUntil ? new Date(p.discountUntil.getTime() + TASHKENT_OFFSET_MS).toISOString().slice(0, 10) : ''
    else out[k] = str(p[k])
  }
  return out
}
