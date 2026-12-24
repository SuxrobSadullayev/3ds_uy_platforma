import { integer, pgTable, uuid } from 'drizzle-orm/pg-core'
import { holdings, propertyType } from './schema'

/** Valuation inputs for a manually added holding (the core `holdings` table has no type/rooms/floor). */
export const holdingDetails = pgTable('holding_details', {
  holdingId: uuid('holding_id')
    .primaryKey()
    .references(() => holdings.id, { onDelete: 'cascade' }),
  type: propertyType('type').notNull(),
  rooms: integer('rooms').notNull(),
  floor: integer('floor'),
  totalFloors: integer('total_floors'),
  yearBuilt: integer('year_built'),
})
