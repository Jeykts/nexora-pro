import { boolean, date, integer, numeric, pgTable, text, timestamp } from 'drizzle-orm/pg-core'

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('emailVerified').notNull().default(false),
  image: text('image'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expiresAt').notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
  ipAddress: text('ipAddress'),
  userAgent: text('userAgent'),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
})

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('accountId').notNull(),
  providerId: text('providerId').notNull(),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('accessToken'),
  refreshToken: text('refreshToken'),
  idToken: text('idToken'),
  accessTokenExpiresAt: timestamp('accessTokenExpiresAt'),
  refreshTokenExpiresAt: timestamp('refreshTokenExpiresAt'),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expiresAt').notNull(),
  createdAt: timestamp('createdAt').defaultNow(),
  updatedAt: timestamp('updatedAt').defaultNow(),
})

export const workspaces = pgTable('nexora_workspaces', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  createdBy: text('created_by').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const memberships = pgTable('nexora_memberships', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id').notNull(),
  userId: text('user_id').notNull(),
  role: text('role').notNull().default('member'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const clients = pgTable('nexora_clients', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id').notNull(),
  createdBy: text('created_by').notNull(),
  name: text('name').notNull(),
  company: text('company'),
  email: text('email'),
  phone: text('phone'),
  industry: text('industry'),
  taxId: text('tax_id'),
  status: text('status').notNull().default('active'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const deals = pgTable('nexora_deals', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id').notNull(),
  createdBy: text('created_by').notNull(),
  clientName: text('client_name').notNull(),
  company: text('company'),
  email: text('email'),
  service: text('service').notNull(),
  stage: text('stage').notNull().default('Nuevo'),
  value: numeric('value', { precision: 14, scale: 2 }).notNull().default('0'),
  probability: integer('probability').notNull().default(10),
  owner: text('owner'),
  nextStep: text('next_step'),
  expectedClose: date('expected_close'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const projects = pgTable('nexora_projects', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id').notNull(),
  createdBy: text('created_by').notNull(),
  clientId: text('client_id'),
  clientName: text('client_name').notNull(),
  name: text('name').notNull(),
  description: text('description'),
  owner: text('owner'),
  status: text('status').notNull().default('Planificación'),
  priority: text('priority').notNull().default('Media'),
  budget: numeric('budget', { precision: 14, scale: 2 }).notNull().default('0'),
  progress: integer('progress').notNull().default(0),
  startDate: date('start_date'),
  dueDate: date('due_date'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const tickets = pgTable('nexora_tickets', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id').notNull(),
  createdBy: text('created_by').notNull(),
  ticketNumber: text('ticket_number').notNull(),
  clientName: text('client_name').notNull(),
  subject: text('subject').notNull(),
  category: text('category').notNull().default('Consulta'),
  priority: text('priority').notNull().default('Normal'),
  status: text('status').notNull().default('Abierto'),
  assignee: text('assignee'),
  dueAt: timestamp('due_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const invoices = pgTable('nexora_invoices', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id').notNull(),
  createdBy: text('created_by').notNull(),
  clientName: text('client_name').notNull(),
  description: text('description').notNull(),
  amount: numeric('amount', { precision: 14, scale: 2 }).notNull(),
  status: text('status').notNull().default('Pendiente'),
  dueDate: date('due_date'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const employees = pgTable('nexora_employees', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id').notNull(),
  createdBy: text('created_by').notNull(),
  fullName: text('full_name').notNull(),
  email: text('email'),
  department: text('department').notNull(),
  jobTitle: text('job_title').notNull(),
  employmentType: text('employment_type').notNull().default('Tiempo completo'),
  status: text('status').notNull().default('Activo'),
  startDate: date('start_date'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const leaveRequests = pgTable('nexora_leave_requests', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id').notNull(),
  createdBy: text('created_by').notNull(),
  employeeId: text('employee_id').notNull(),
  employeeName: text('employee_name').notNull(),
  leaveType: text('leave_type').notNull(),
  startDate: date('start_date').notNull(),
  endDate: date('end_date').notNull(),
  reason: text('reason'),
  status: text('status').notNull().default('Pendiente'),
  reviewedBy: text('reviewed_by'),
  reviewedAt: timestamp('reviewed_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const expenses = pgTable('nexora_expenses', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id').notNull(),
  createdBy: text('created_by').notNull(),
  supplier: text('supplier').notNull(),
  description: text('description').notNull(),
  category: text('category').notNull(),
  amount: numeric('amount', { precision: 14, scale: 2 }).notNull(),
  status: text('status').notNull().default('Pendiente'),
  dueDate: date('due_date'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const vendors = pgTable('nexora_vendors', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id').notNull(),
  createdBy: text('created_by').notNull(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  contactName: text('contact_name'),
  email: text('email'),
  phone: text('phone'),
  taxId: text('tax_id'),
  status: text('status').notNull().default('Activo'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const assets = pgTable('nexora_assets', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id').notNull(),
  createdBy: text('created_by').notNull(),
  code: text('code').notNull(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  serialNumber: text('serial_number'),
  purchaseValue: numeric('purchase_value', { precision: 14, scale: 2 }).notNull().default('0'),
  purchaseDate: date('purchase_date'),
  warrantyUntil: date('warranty_until'),
  location: text('location'),
  assignee: text('assignee'),
  status: text('status').notNull().default('Disponible'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const developments = pgTable('nexora_developments', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id').notNull(),
  createdBy: text('created_by').notNull(),
  name: text('name').notNull(),
  projectName: text('project_name'),
  repositoryUrl: text('repository_url'),
  branch: text('branch').notNull().default('main'),
  environment: text('environment').notNull().default('Desarrollo'),
  version: text('version').notNull().default('0.1.0'),
  owner: text('owner'),
  status: text('status').notNull().default('En desarrollo'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const budgets = pgTable('nexora_budgets', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id').notNull(),
  createdBy: text('created_by').notNull(),
  name: text('name').notNull(),
  period: text('period').notNull(),
  department: text('department').notNull(),
  category: text('category').notNull(),
  approvedAmount: numeric('approved_amount', { precision: 14, scale: 2 }).notNull(),
  executedAmount: numeric('executed_amount', { precision: 14, scale: 2 }).notNull().default('0'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const projectTasks = pgTable('nexora_project_tasks', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id').notNull(),
  createdBy: text('created_by').notNull(),
  projectId: text('project_id').notNull(),
  title: text('title').notNull(),
  type: text('type').notNull().default('Tarea'),
  assignee: text('assignee'),
  status: text('status').notNull().default('Pendiente'),
  priority: text('priority').notNull().default('Media'),
  startDate: date('start_date'),
  dueDate: date('due_date'),
  estimatedHours: integer('estimated_hours').notNull().default(0),
  actualHours: integer('actual_hours').notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const quotations = pgTable('nexora_quotations', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id').notNull(),
  createdBy: text('created_by').notNull(),
  dealId: text('deal_id'),
  number: text('number').notNull(),
  clientName: text('client_name').notNull(),
  company: text('company'),
  service: text('service').notNull(),
  description: text('description'),
  subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull(),
  taxRate: numeric('tax_rate', { precision: 6, scale: 2 }).notNull().default('0'),
  total: numeric('total', { precision: 14, scale: 2 }).notNull(),
  validUntil: date('valid_until'),
  terms: text('terms'),
  status: text('status').notNull().default('Borrador'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const contracts = pgTable('nexora_contracts', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id').notNull(),
  createdBy: text('created_by').notNull(),
  clientId: text('client_id'),
  clientName: text('client_name').notNull(),
  projectId: text('project_id'),
  number: text('number').notNull(),
  title: text('title').notNull(),
  amount: numeric('amount', { precision: 14, scale: 2 }).notNull(),
  startDate: date('start_date'),
  endDate: date('end_date'),
  terms: text('terms'),
  status: text('status').notNull().default('Borrador'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const clientAccess = pgTable('nexora_client_access', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id').notNull(),
  clientId: text('client_id').notNull(),
  userId: text('user_id'),
  email: text('email').notNull(),
  status: text('status').notNull().default('Habilitado'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const portalRequests = pgTable('nexora_portal_requests', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id').notNull(),
  clientId: text('client_id').notNull(),
  projectId: text('project_id'),
  type: text('type').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  attachmentReference: text('attachment_reference'),
  status: text('status').notNull().default('Pendiente'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const products = pgTable('nexora_products', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id').notNull(),
  createdBy: text('created_by').notNull(),
  code: text('code').notNull(),
  name: text('name').notNull(),
  brand: text('brand'),
  category: text('category').notNull().default('General'),
  unit: text('unit').notNull().default('unidad'),
  stock: integer('stock').notNull().default(0),
  minimumStock: integer('minimum_stock').notNull().default(0),
  source: text('source').notNull().default('manual'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
})
