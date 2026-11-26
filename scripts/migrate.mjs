import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import pg from 'pg'

const { Pool } = pg

if (!process.env.DATABASE_URL) {
  const envPath = resolve(process.cwd(), '.env.local')
  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const separator = line.indexOf('=')
    if (separator > 0) process.env[line.slice(0, separator)] ??= line.slice(separator + 1)
  }
}

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL no está configurada.')

const pool = new Pool({ connectionString: process.env.DATABASE_URL })
const statements = [
  `CREATE TABLE IF NOT EXISTS nexora_expenses (
    id text PRIMARY KEY, workspace_id text NOT NULL, created_by text NOT NULL,
    supplier text NOT NULL, description text NOT NULL, category text NOT NULL,
    amount numeric(14, 2) NOT NULL, status text NOT NULL DEFAULT 'Pendiente',
    due_date date, created_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS nexora_vendors (
    id text PRIMARY KEY, workspace_id text NOT NULL, created_by text NOT NULL,
    name text NOT NULL, category text NOT NULL, contact_name text, email text,
    phone text, tax_id text, status text NOT NULL DEFAULT 'Activo',
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS nexora_assets (
    id text PRIMARY KEY, workspace_id text NOT NULL, created_by text NOT NULL,
    code text NOT NULL, name text NOT NULL, category text NOT NULL,
    serial_number text, purchase_value numeric(14, 2) NOT NULL DEFAULT 0,
    purchase_date date, warranty_until date, location text, assignee text,
    status text NOT NULL DEFAULT 'Disponible', created_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS nexora_developments (
    id text PRIMARY KEY, workspace_id text NOT NULL, created_by text NOT NULL,
    name text NOT NULL, project_name text, repository_url text,
    branch text NOT NULL DEFAULT 'main', environment text NOT NULL DEFAULT 'Desarrollo',
    version text NOT NULL DEFAULT '0.1.0', owner text,
    status text NOT NULL DEFAULT 'En desarrollo', created_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS nexora_budgets (
    id text PRIMARY KEY, workspace_id text NOT NULL, created_by text NOT NULL,
    name text NOT NULL, period text NOT NULL, department text NOT NULL,
    category text NOT NULL, approved_amount numeric(14, 2) NOT NULL,
    executed_amount numeric(14, 2) NOT NULL DEFAULT 0,
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS nexora_project_tasks (
    id text PRIMARY KEY, workspace_id text NOT NULL, created_by text NOT NULL,
    project_id text NOT NULL, title text NOT NULL, type text NOT NULL DEFAULT 'Tarea',
    assignee text, status text NOT NULL DEFAULT 'Pendiente',
    priority text NOT NULL DEFAULT 'Media', start_date date, due_date date,
    estimated_hours integer NOT NULL DEFAULT 0, actual_hours integer NOT NULL DEFAULT 0,
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS nexora_quotations (
    id text PRIMARY KEY, workspace_id text NOT NULL, created_by text NOT NULL,
    deal_id text, number text NOT NULL, client_name text NOT NULL, company text,
    service text NOT NULL, description text, subtotal numeric(14, 2) NOT NULL,
    tax_rate numeric(6, 2) NOT NULL DEFAULT 0, total numeric(14, 2) NOT NULL,
    valid_until date, terms text, status text NOT NULL DEFAULT 'Borrador',
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS nexora_contracts (
    id text PRIMARY KEY, workspace_id text NOT NULL, created_by text NOT NULL,
    client_id text, client_name text NOT NULL, project_id text, number text NOT NULL,
    title text NOT NULL, amount numeric(14, 2) NOT NULL, start_date date,
    end_date date, terms text, status text NOT NULL DEFAULT 'Borrador',
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS nexora_client_access (
    id text PRIMARY KEY, workspace_id text NOT NULL, client_id text NOT NULL,
    user_id text, email text NOT NULL, status text NOT NULL DEFAULT 'Habilitado',
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS nexora_portal_requests (
    id text PRIMARY KEY, workspace_id text NOT NULL, client_id text NOT NULL,
    project_id text, type text NOT NULL, title text NOT NULL,
    description text NOT NULL, attachment_reference text,
    status text NOT NULL DEFAULT 'Pendiente', created_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS nexora_products (
    id text PRIMARY KEY, workspace_id text NOT NULL, created_by text NOT NULL,
    code text NOT NULL, name text NOT NULL, brand text, category text NOT NULL DEFAULT 'General',
    unit text NOT NULL DEFAULT 'unidad', stock integer NOT NULL DEFAULT 0,
    minimum_stock integer NOT NULL DEFAULT 0, source text NOT NULL DEFAULT 'manual',
    created_at timestamp NOT NULL DEFAULT now(), updated_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS nexora_expenses_workspace_idx ON nexora_expenses (workspace_id)`,
  `CREATE INDEX IF NOT EXISTS nexora_vendors_workspace_idx ON nexora_vendors (workspace_id)`,
  `CREATE INDEX IF NOT EXISTS nexora_assets_workspace_idx ON nexora_assets (workspace_id)`,
  `CREATE INDEX IF NOT EXISTS nexora_developments_workspace_idx ON nexora_developments (workspace_id)`,
  `CREATE INDEX IF NOT EXISTS nexora_budgets_workspace_idx ON nexora_budgets (workspace_id)`,
  `CREATE INDEX IF NOT EXISTS nexora_project_tasks_workspace_idx ON nexora_project_tasks (workspace_id)`,
  `CREATE INDEX IF NOT EXISTS nexora_project_tasks_project_idx ON nexora_project_tasks (project_id)`,
  `CREATE INDEX IF NOT EXISTS nexora_quotations_workspace_idx ON nexora_quotations (workspace_id)`,
  `CREATE INDEX IF NOT EXISTS nexora_contracts_workspace_idx ON nexora_contracts (workspace_id)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS nexora_client_access_email_idx ON nexora_client_access (workspace_id, email)`,
  `CREATE INDEX IF NOT EXISTS nexora_client_access_user_idx ON nexora_client_access (user_id)`,
  `CREATE INDEX IF NOT EXISTS nexora_portal_requests_client_idx ON nexora_portal_requests (client_id)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS nexora_products_code_idx ON nexora_products (workspace_id, code)`,
]

try {
  for (const statement of statements) await pool.query(statement)
  console.log('Migración de Nexora OS completada.')
} finally {
  await pool.end()
}
