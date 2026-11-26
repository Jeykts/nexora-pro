import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'

const globalForDb = globalThis as unknown as { pool?: Pool }

export const pool = globalForDb.pool ?? new Pool({ connectionString: process.env.DATABASE_URL })
if (process.env.NODE_ENV !== 'production') globalForDb.pool = pool

export const db = drizzle(pool, { schema })

let inventorySchemaReady: Promise<void> | undefined

export function ensureInventorySchema() {
  inventorySchemaReady ??= (async () => {
    await pool.query(`CREATE TABLE IF NOT EXISTS nexora_products (
      id text PRIMARY KEY, workspace_id text NOT NULL, created_by text NOT NULL,
      code text NOT NULL, name text NOT NULL, brand text, category text NOT NULL DEFAULT 'General',
      unit text NOT NULL DEFAULT 'unidad', stock integer NOT NULL DEFAULT 0,
      minimum_stock integer NOT NULL DEFAULT 0, source text NOT NULL DEFAULT 'manual',
      created_at timestamp NOT NULL DEFAULT now(), updated_at timestamp NOT NULL DEFAULT now()
    )`)
    await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS nexora_products_code_idx
      ON nexora_products (workspace_id, code)`)
  })()
  return inventorySchemaReady
}
