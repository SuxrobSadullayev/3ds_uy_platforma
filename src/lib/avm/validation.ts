import { z } from 'zod'
import { propertyType } from '@/lib/db/schema'
import { intInput, numInput, region } from '@/lib/validation/common'

const currentYear = new Date().getFullYear()

/** Subject property for a valuation (public form, investor holdings). */
export const valuationFields = {
  type: z.enum(propertyType.enumValues),
  region,
  district: z.string().trim().min(2).max(80),
  areaM2: numInput(5, 100_000),
  rooms: intInput(0, 100),
  floor: intInput(-3, 200).optional(),
  totalFloors: intInput(1, 200).optional(),
  yearBuilt: intInput(1850, currentYear + 5).optional(),
}

export const floorWithinBuilding = (v: { floor?: number; totalFloors?: number }) =>
  v.floor == null || v.totalFloors == null || v.floor <= v.totalFloors

export const valuationSchema = z
  .object(valuationFields)
  .refine(floorWithinBuilding, { path: ['floor'], message: "Qavat binoning qavatlar sonidan oshmasligi kerak" })
