import { getTableName, sql, type Column, type SQL } from 'drizzle-orm'

/**
 * "table"."column". Drizzle renders columns of a single-table select unqualified, so inside a
 * correlated subquery `${outerTable.id}` would silently bind to the inner table. Use this for outer refs.
 */
export const outer = (col: Column): SQL => sql`${sql.identifier(getTableName(col.table))}.${sql.identifier(col.name)}`
