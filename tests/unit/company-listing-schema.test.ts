import { describe, expect, it } from 'vitest'
import {
  changedCoreFields,
  EMPTY_LISTING,
  endOfDayTashkent,
  fieldErrorsOf,
  isAllowedTourHost,
  makeListingSchema,
  propertyToFormValues,
  stepOfField,
  toPropertyColumns,
  visibleSteps,
  type ListingFormValues,
} from '@/lib/company/listing-schema'

const NOW = Date.parse('2026-06-01T12:00:00+05:00')
const schema = makeListingSchema(() => NOW)

const valid: ListingFormValues = {
  ...EMPTY_LISTING,
  type: 'apartment',
  dealType: 'sale',
  title: '3 xonali kvartira, Yunusobod',
  description: "Yangi ta'mirlangan, metroga yaqin, hujjatlari tayyor kvartira.",
  region: 'Toshkent shahri',
  district: 'Yunusobod',
  address: '2-mavze, 15-uy',
  areaM2: '75,5',
  rooms: '3',
  floor: '4',
  totalFloors: '9',
  price: '1 250 000 000',
}

function errors(v: Partial<ListingFormValues>): Record<string, string> {
  const r = schema.safeParse({ ...valid, ...v })
  return r.success ? {} : fieldErrorsOf(r.error)
}

describe('listing schema', () => {
  it('accepts a complete listing and parses numbers from form strings', () => {
    const r = schema.safeParse(valid)
    expect(r.success).toBe(true)
    if (!r.success) return
    expect(r.data.areaM2).toBe(75.5)
    expect(r.data.price).toBe(1_250_000_000)
    expect(r.data.floor).toBe(4)
    expect(r.data.yearBuilt).toBeUndefined()
  })

  it.each([
    ['areaM2', '4', 'areaRange'],
    ['areaM2', '100001', 'areaRange'],
    ['areaM2', 'abc', 'areaRange'],
    ['rooms', '51', 'roomsRange'],
    ['rooms', '2.5', 'roomsRange'],
    ['title', 'abc', 'titleLength'],
    ['description', 'qisqa', 'descriptionLength'],
    ['price', '0', 'priceRange'],
    ['cadastralNumber', 'abc', 'cadastral'],
    ['constructionCameraUrl', 'http://cam.example.com/live', 'httpsUrl'],
  ] as const)('rejects %s=%j with %s', (field, value, code) => {
    expect(errors({ [field]: value })[field]).toBe(code)
  })

  it('requires floor <= totalFloors', () => {
    expect(errors({ floor: '10', totalFloors: '9' }).floor).toBe('floorAboveTotal')
    expect(errors({ floor: '9', totalFloors: '9' })).toEqual({})
  })

  it('reports cross-field errors even while other fields are still empty', () => {
    expect(errors({ price: '', title: '', floor: '12', totalFloors: '9' }).floor).toBe('floorAboveTotal')
  })

  it('requires both coordinates or neither', () => {
    expect(errors({ lat: '41.3' }).lng).toBe('coordsPair')
    expect(errors({ lat: '41.3', lng: '69.2' })).toEqual({})
  })

  it('requires a future end date when a discount is set, and a percent when a date is set', () => {
    expect(errors({ discountPercent: '10' }).discountUntil).toBe('discountUntilRequired')
    expect(errors({ discountPercent: '10', discountUntil: '2026-05-31' }).discountUntil).toBe('discountUntilFuture')
    expect(errors({ discountPercent: '10', discountUntil: '2026-06-01' })).toEqual({}) // end of today in Tashkent
    expect(errors({ discountUntil: '2026-07-01' }).discountPercent).toBe('discountPercentRequired')
    expect(errors({ discountPercent: '95', discountUntil: '2026-07-01' }).discountPercent).toBe('discountRange')
  })

  it('allows mortgage only for sale', () => {
    expect(errors({ dealType: 'rent', mortgageAvailable: true }).mortgageAvailable).toBe('mortgageSaleOnly')
  })

  it('only accepts Matterport / CloudPano tours', () => {
    expect(errors({ tour360Url: 'https://evil.example.com/tour' }).tour360Url).toBe('tourHost')
    expect(errors({ tour360Url: 'https://my.matterport.com/show/?m=abc' })).toEqual({})
    expect(isAllowedTourHost('https://app.cloudpano.com/tours/x')).toBe(true)
    expect(isAllowedTourHost('https://cloudpano.com.evil.io/x')).toBe(false)
  })

  describe('rent-to-own', () => {
    const r2o = { r2oEnabled: true, r2oMonthlyPayment: '10 000 000', r2oMinMonths: '24', r2oPriceLockUntil: '2027-06-01', r2oBuybackTerms: "To'lovlarning 60% narxga hisoblanadi, istalgan oyda sotib olish mumkin." }

    it('accepts complete terms', () => {
      expect(errors(r2o)).toEqual({})
    })

    it('requires every field when enabled', () => {
      const e = errors({ r2oEnabled: true })
      expect(e.r2oMonthlyPayment).toBe('r2oMonthlyRequired')
      expect(e.r2oMinMonths).toBe('r2oMinMonthsRange')
      expect(e.r2oPriceLockUntil).toBe('r2oPriceLockRequired')
      expect(e.r2oBuybackTerms).toBe('r2oTermsLength')
    })

    it('is sale-only, needs a future price lock and sane payments', () => {
      expect(errors({ ...r2o, dealType: 'rent' }).r2oEnabled).toBe('r2oSaleOnly')
      expect(errors({ ...r2o, r2oPriceLockUntil: '2026-01-01' }).r2oPriceLockUntil).toBe('r2oPriceLockFuture')
      expect(errors({ ...r2o, r2oMonthlyPayment: '1 250 000 000' }).r2oMonthlyPayment).toBe('r2oMonthlyTooHigh')
      // 60 000 000 × 24 = 1.44 bn > 1.25 bn price
      expect(errors({ ...r2o, r2oMonthlyPayment: '60 000 000' }).r2oMinMonths).toBe('r2oTotalTooHigh')
    })

    it('ignores R2O fields when disabled', () => {
      expect(errors({ r2oEnabled: false, r2oMinMonths: '' })).toEqual({})
    })
  })
})

describe('wizard helpers', () => {
  it('shows the construction step only for buildings under construction', () => {
    expect(visibleSteps('apartment')).not.toContain('construction')
    expect(visibleSteps('under_construction')).toContain('construction')
    expect(stepOfField('r2oMinMonths')).toBe('r2o')
    expect(stepOfField('tour360Url')).toBe('media')
  })

  it('clears hidden sections when converting to columns', () => {
    const r = schema.parse({ ...valid, constructionStage: 'Karkas', constructionPercent: '40', discountPercent: '5', discountUntil: '2026-06-30' })
    const cols = toPropertyColumns(r)
    expect(cols.constructionStage).toBeNull()
    expect(cols.r2oMonthlyPayment).toBeNull()
    expect(cols.discountUntil?.getTime()).toBe(endOfDayTashkent('2026-06-30'))
    const uc = toPropertyColumns(schema.parse({ ...valid, type: 'under_construction', constructionStage: 'Karkas', constructionPercent: '40' }))
    expect(uc.constructionStage).toBe('Karkas')
    expect(uc.constructionPercent).toBe(40)
  })

  it('round-trips stored values into the form', () => {
    const cols = toPropertyColumns(schema.parse({ ...valid, discountPercent: '5', discountUntil: '2026-06-30' }))
    const back = propertyToFormValues({ ...cols, r2oPriceLockUntil: null })
    expect(back.discountUntil).toBe('2026-06-30')
    expect(back.areaM2).toBe('75.5')
    expect(schema.safeParse(back).success).toBe(true)
  })

  it('detects core field changes but not price changes', () => {
    const before = toPropertyColumns(schema.parse(valid))
    expect(changedCoreFields(before, { ...before, price: 1 })).toEqual([])
    expect(changedCoreFields(before, { ...before, areaM2: 80, lat: null })).toEqual(['areaM2'])
    expect(changedCoreFields({ ...before, cadastralNumber: null }, { ...before, cadastralNumber: '' })).toEqual([])
  })
})
