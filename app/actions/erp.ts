'use server'

import { auth } from '@/lib/auth'
import { db, ensureInventorySchema } from '@/lib/db'
import { assets, budgets, clientAccess, clients, contracts, deals, developments, employees, expenses, invoices, leaveRequests, memberships, portalRequests, products, projects, projectTasks, quotations, tickets, vendors, workspaces } from '@/lib/db/schema'
import { and, desc, eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'

async function getWorkspaceContext() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error('Unauthorized')

  let [membership] = await db.select().from(memberships).where(eq(memberships.userId, session.user.id)).limit(1)
  if (!membership) {
    const workspaceId = `workspace-${session.user.id}`
    await db.insert(workspaces).values({
      id: workspaceId,
      name: 'Nexora Soluciones',
      createdBy: session.user.id,
    }).onConflictDoNothing()
    await db.insert(memberships).values({
      id: `membership-${session.user.id}`,
      workspaceId,
      userId: session.user.id,
      role: 'owner',
    }).onConflictDoNothing()
    ;[membership] = await db.select().from(memberships).where(eq(memberships.userId, session.user.id)).limit(1)
  }
  if (!membership) throw new Error('Workspace unavailable')
  return { userId: session.user.id, workspaceId: membership.workspaceId, role: membership.role }
}

async function requireTeamManager() {
  const context = await getWorkspaceContext()
  if (!['owner', 'admin'].includes(context.role)) throw new Error('No tenés permisos para acceder a Recursos Humanos.')
  return context
}

function valueOf(form: Record<string, unknown>, key: string) {
  return typeof form[key] === 'string' ? (form[key] as string).trim() : ''
}

function amountOf(form: Record<string, unknown>, key: string) {
  const parsed = Number(valueOf(form, key).replace(',', '.'))
  if (!Number.isFinite(parsed) || parsed < 0) throw new Error('Ingresá un importe válido.')
  return parsed.toFixed(2)
}

export async function getWorkspaceData() {
  const context = await getWorkspaceContext()
  await ensureInventorySchema()
  const { workspaceId } = context
  const canManageTeam = ['owner', 'admin'].includes(context.role)
  const [clientRows, dealRows, projectRows, ticketRows, invoiceRows, employeeRows, leaveRows, expenseRows, vendorRows, assetRows, developmentRows, budgetRows, taskRows, quotationRows, contractRows, accessRows, portalRequestRows, productRows] = await Promise.all([
    db.select().from(clients).where(eq(clients.workspaceId, workspaceId)).orderBy(desc(clients.createdAt)),
    db.select().from(deals).where(eq(deals.workspaceId, workspaceId)).orderBy(desc(deals.createdAt)),
    db.select().from(projects).where(eq(projects.workspaceId, workspaceId)).orderBy(desc(projects.createdAt)),
    db.select().from(tickets).where(eq(tickets.workspaceId, workspaceId)).orderBy(desc(tickets.createdAt)),
    db.select().from(invoices).where(eq(invoices.workspaceId, workspaceId)).orderBy(desc(invoices.createdAt)),
    canManageTeam ? db.select().from(employees).where(eq(employees.workspaceId, workspaceId)).orderBy(desc(employees.createdAt)) : Promise.resolve([]),
    canManageTeam ? db.select().from(leaveRequests).where(eq(leaveRequests.workspaceId, workspaceId)).orderBy(desc(leaveRequests.createdAt)) : Promise.resolve([]),
    db.select().from(expenses).where(eq(expenses.workspaceId, workspaceId)).orderBy(desc(expenses.createdAt)),
    db.select().from(vendors).where(eq(vendors.workspaceId, workspaceId)).orderBy(desc(vendors.createdAt)),
    db.select().from(assets).where(eq(assets.workspaceId, workspaceId)).orderBy(desc(assets.createdAt)),
    db.select().from(developments).where(eq(developments.workspaceId, workspaceId)).orderBy(desc(developments.createdAt)),
    db.select().from(budgets).where(eq(budgets.workspaceId, workspaceId)).orderBy(desc(budgets.createdAt)),
    db.select().from(projectTasks).where(eq(projectTasks.workspaceId, workspaceId)).orderBy(desc(projectTasks.createdAt)),
    db.select().from(quotations).where(eq(quotations.workspaceId, workspaceId)).orderBy(desc(quotations.createdAt)),
    db.select().from(contracts).where(eq(contracts.workspaceId, workspaceId)).orderBy(desc(contracts.createdAt)),
    db.select().from(clientAccess).where(eq(clientAccess.workspaceId, workspaceId)).orderBy(desc(clientAccess.createdAt)),
    db.select().from(portalRequests).where(eq(portalRequests.workspaceId, workspaceId)).orderBy(desc(portalRequests.createdAt)),
    db.select().from(products).where(eq(products.workspaceId, workspaceId)).orderBy(desc(products.updatedAt)),
  ])
  const paidInvoices = invoiceRows.filter((invoice) => invoice.status === 'Pagada')
  const pendingInvoices = invoiceRows.filter((invoice) => invoice.status !== 'Pagada')
  const total = (items: { amount?: string; value?: string }[]) => items.reduce((sum, item) => sum + Number(item.amount ?? item.value ?? 0), 0)
  const monthlyRevenue = Array.from({ length: 6 }, (_, index) => {
    const monthDate = new Date()
    monthDate.setDate(1)
    monthDate.setMonth(monthDate.getMonth() - (5 - index))
    const month = monthDate.toLocaleDateString('es-AR', { month: 'short' }).replace('.', '')
    const monthValue = paidInvoices
      .filter((invoice) => invoice.createdAt.getFullYear() === monthDate.getFullYear() && invoice.createdAt.getMonth() === monthDate.getMonth())
      .reduce((sum, invoice) => sum + Number(invoice.amount), 0)
    return { month, total: monthValue }
  })

  return {
    user: (await auth.api.getSession({ headers: await headers() }))?.user ?? null,
    clients: clientRows,
    deals: dealRows,
    projects: projectRows,
    tickets: ticketRows,
    invoices: invoiceRows,
    employees: employeeRows,
    leaveRequests: leaveRows,
    expenses: expenseRows,
    vendors: vendorRows,
    assets: assetRows,
    developments: developmentRows,
    budgets: budgetRows,
    projectTasks: taskRows,
    quotations: quotationRows,
    contracts: contractRows,
    clientAccess: accessRows,
    portalRequests: portalRequestRows,
    products: productRows,
    canManageTeam,
    metrics: {
      clientCount: clientRows.length,
      activeProjects: projectRows.filter((project) => project.status !== 'Finalizado').length,
      openTickets: ticketRows.filter((ticket) => !['Resuelto', 'Cerrado'].includes(ticket.status)).length,
      pipeline: total(dealRows.filter((deal) => !['Ganado', 'Perdido'].includes(deal.stage))),
      collected: total(paidInvoices),
      receivables: total(pendingInvoices),
      expenses: total(expenseRows),
      operatingResult: total(paidInvoices) - total(expenseRows),
      monthlyRevenue,
    },
  }
}

export async function createRecord(kind: string, form: Record<string, unknown>) {
  const { userId, workspaceId } = await getWorkspaceContext()
  if (kind === 'product') await ensureInventorySchema()
  const id = crypto.randomUUID()
  if (kind === 'client') {
    const name = valueOf(form, 'name')
    if (!name) throw new Error('El nombre del contacto es obligatorio.')
    await db.insert(clients).values({
      id, workspaceId, createdBy: userId, name,
      company: valueOf(form, 'company') || null,
      email: valueOf(form, 'email') || null,
      phone: valueOf(form, 'phone') || null,
      industry: valueOf(form, 'industry') || null,
      taxId: valueOf(form, 'taxId') || null,
    })
  } else if (kind === 'deal') {
    const clientName = valueOf(form, 'clientName')
    const service = valueOf(form, 'service')
    if (!clientName || !service) throw new Error('Completá el contacto y el servicio.')
    await db.insert(deals).values({
      id, workspaceId, createdBy: userId, clientName, service,
      company: valueOf(form, 'company') || null,
      email: valueOf(form, 'email') || null,
      value: amountOf(form, 'value'),
      probability: Math.min(100, Math.max(0, Number(valueOf(form, 'probability')) || 10)),
      owner: valueOf(form, 'owner') || null,
      nextStep: valueOf(form, 'nextStep') || null,
    })
  } else if (kind === 'project') {
    const name = valueOf(form, 'name')
    const clientName = valueOf(form, 'clientName')
    if (!name || !clientName) throw new Error('Completá el nombre del proyecto y del cliente.')
    await db.insert(projects).values({
      id, workspaceId, createdBy: userId, name, clientName,
      description: valueOf(form, 'description') || null,
      owner: valueOf(form, 'owner') || null,
      priority: valueOf(form, 'priority') || 'Media',
      budget: amountOf(form, 'budget'),
      dueDate: valueOf(form, 'dueDate') || null,
    })
  } else if (kind === 'ticket') {
    const subject = valueOf(form, 'subject')
    const clientName = valueOf(form, 'clientName')
    if (!subject || !clientName) throw new Error('Completá el asunto y el cliente.')
    await db.insert(tickets).values({
      id, workspaceId, createdBy: userId,
      ticketNumber: `NX-${Date.now().toString().slice(-6)}`,
      subject, clientName,
      category: valueOf(form, 'category') || 'Consulta',
      priority: valueOf(form, 'priority') || 'Normal',
      assignee: valueOf(form, 'assignee') || null,
    })
  } else if (kind === 'invoice') {
    const clientName = valueOf(form, 'clientName')
    const description = valueOf(form, 'description')
    if (!clientName || !description) throw new Error('Completá el cliente y el concepto.')
    await db.insert(invoices).values({
      id, workspaceId, createdBy: userId, clientName, description,
      amount: amountOf(form, 'amount'),
      dueDate: valueOf(form, 'dueDate') || null,
    })
  } else if (kind === 'employee') {
    await requireTeamManager()
    const fullName = valueOf(form, 'fullName')
    const department = valueOf(form, 'department')
    const jobTitle = valueOf(form, 'jobTitle')
    if (!fullName || !department || !jobTitle) throw new Error('Completá nombre, área y puesto.')
    const email = valueOf(form, 'email')
    if (email && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) throw new Error('Ingresá un correo válido.')
    await db.insert(employees).values({
      id, workspaceId, createdBy: userId, fullName, department, jobTitle,
      email: email || null,
      employmentType: valueOf(form, 'employmentType') || 'Tiempo completo',
      startDate: valueOf(form, 'startDate') || null,
    })
  } else if (kind === 'leave') {
    await requireTeamManager()
    const employeeId = valueOf(form, 'employeeId')
    const leaveType = valueOf(form, 'leaveType')
    const startDate = valueOf(form, 'startDate')
    const endDate = valueOf(form, 'endDate')
    const [employee] = await db.select().from(employees).where(and(eq(employees.id, employeeId), eq(employees.workspaceId, workspaceId))).limit(1)
    if (!employee || !leaveType || !startDate || !endDate || endDate < startDate) throw new Error('Revisá la persona y el período de la licencia.')
    await db.insert(leaveRequests).values({
      id, workspaceId, createdBy: userId, employeeId, employeeName: employee.fullName,
      leaveType, startDate, endDate, reason: valueOf(form, 'reason') || null,
    })
  } else if (kind === 'expense') {
    const supplier = valueOf(form, 'supplier')
    const description = valueOf(form, 'description')
    if (!supplier || !description) throw new Error('Completá el proveedor y el concepto.')
    await db.insert(expenses).values({
      id, workspaceId, createdBy: userId, supplier, description,
      category: valueOf(form, 'category') || 'Gastos generales',
      amount: amountOf(form, 'amount'),
      status: valueOf(form, 'status') || 'Pendiente',
      dueDate: valueOf(form, 'dueDate') || null,
    })
  } else if (kind === 'vendor') {
    const name = valueOf(form, 'name')
    const category = valueOf(form, 'category')
    if (!name || !category) throw new Error('Completá el nombre y la categoría del proveedor.')
    await db.insert(vendors).values({
      id, workspaceId, createdBy: userId, name, category,
      contactName: valueOf(form, 'contactName') || null,
      email: valueOf(form, 'email') || null,
      phone: valueOf(form, 'phone') || null,
      taxId: valueOf(form, 'taxId') || null,
    })
  } else if (kind === 'asset') {
    const name = valueOf(form, 'name')
    const category = valueOf(form, 'category')
    if (!name || !category) throw new Error('Completá el nombre y la categoría del activo.')
    await db.insert(assets).values({
      id, workspaceId, createdBy: userId, name, category,
      code: valueOf(form, 'code') || `ACT-${Date.now().toString().slice(-6)}`,
      serialNumber: valueOf(form, 'serialNumber') || null,
      purchaseValue: amountOf(form, 'purchaseValue'),
      purchaseDate: valueOf(form, 'purchaseDate') || null,
      warrantyUntil: valueOf(form, 'warrantyUntil') || null,
      location: valueOf(form, 'location') || null,
      assignee: valueOf(form, 'assignee') || null,
      status: valueOf(form, 'status') || 'Disponible',
    })
  } else if (kind === 'development') {
    const name = valueOf(form, 'name')
    if (!name) throw new Error('Completá el nombre del desarrollo.')
    await db.insert(developments).values({
      id, workspaceId, createdBy: userId, name,
      projectName: valueOf(form, 'projectName') || null,
      repositoryUrl: valueOf(form, 'repositoryUrl') || null,
      branch: valueOf(form, 'branch') || 'main',
      environment: valueOf(form, 'environment') || 'Desarrollo',
      version: valueOf(form, 'version') || '0.1.0',
      owner: valueOf(form, 'owner') || null,
    })
  } else if (kind === 'budget') {
    const name = valueOf(form, 'name')
    if (!name) throw new Error('Completá el nombre del presupuesto.')
    await db.insert(budgets).values({
      id, workspaceId, createdBy: userId, name,
      period: valueOf(form, 'period') || 'Mensual',
      department: valueOf(form, 'department') || 'General',
      category: valueOf(form, 'category') || 'Gastos generales',
      approvedAmount: amountOf(form, 'approvedAmount'),
      executedAmount: amountOf(form, 'executedAmount'),
    })
  } else if (kind === 'task') {
    const projectId = valueOf(form, 'projectId')
    const title = valueOf(form, 'title')
    const [project] = await db.select({ id: projects.id }).from(projects).where(and(eq(projects.id, projectId), eq(projects.workspaceId, workspaceId))).limit(1)
    if (!project || !title) throw new Error('Seleccioná un proyecto y completá la tarea.')
    const estimatedHours = Math.max(0, Number(valueOf(form, 'estimatedHours')) || 0)
    await db.insert(projectTasks).values({
      id, workspaceId, createdBy: userId, projectId, title,
      type: valueOf(form, 'type') || 'Tarea',
      assignee: valueOf(form, 'assignee') || null,
      priority: valueOf(form, 'priority') || 'Media',
      startDate: valueOf(form, 'startDate') || null,
      dueDate: valueOf(form, 'dueDate') || null,
      estimatedHours,
    })
  } else if (kind === 'quotation') {
    const clientName = valueOf(form, 'clientName')
    const service = valueOf(form, 'service')
    if (!clientName || !service) throw new Error('Completá el cliente y el servicio.')
    const subtotal = Number(amountOf(form, 'subtotal'))
    const taxRate = Math.min(100, Math.max(0, Number(valueOf(form, 'taxRate')) || 0))
    await db.insert(quotations).values({
      id, workspaceId, createdBy: userId,
      dealId: valueOf(form, 'dealId') || null,
      number: `PRE-${Date.now().toString().slice(-6)}`,
      clientName, company: valueOf(form, 'company') || null, service,
      description: valueOf(form, 'description') || null,
      subtotal: subtotal.toFixed(2), taxRate: taxRate.toFixed(2),
      total: (subtotal * (1 + taxRate / 100)).toFixed(2),
      validUntil: valueOf(form, 'validUntil') || null,
      terms: valueOf(form, 'terms') || null,
      status: valueOf(form, 'status') || 'Borrador',
    })
  } else if (kind === 'contract') {
    const clientId = valueOf(form, 'clientId')
    const title = valueOf(form, 'title')
    const [client] = await db.select().from(clients).where(and(eq(clients.id, clientId), eq(clients.workspaceId, workspaceId))).limit(1)
    if (!client || !title) throw new Error('Seleccioná un cliente y completá el contrato.')
    await db.insert(contracts).values({
      id, workspaceId, createdBy: userId, clientId, clientName: client.company || client.name,
      projectId: valueOf(form, 'projectId') || null,
      number: `CTR-${Date.now().toString().slice(-6)}`, title,
      amount: amountOf(form, 'amount'),
      startDate: valueOf(form, 'startDate') || null,
      endDate: valueOf(form, 'endDate') || null,
      terms: valueOf(form, 'terms') || null,
      status: valueOf(form, 'status') || 'Borrador',
    })
  } else if (kind === 'clientAccess') {
    const clientId = valueOf(form, 'clientId')
    const email = valueOf(form, 'email').toLowerCase()
    const [client] = await db.select({ id: clients.id }).from(clients).where(and(eq(clients.id, clientId), eq(clients.workspaceId, workspaceId))).limit(1)
    if (!client || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Seleccioná un cliente e ingresá un correo válido.')
    const [existing] = await db.select({ id: clientAccess.id }).from(clientAccess).where(and(eq(clientAccess.workspaceId, workspaceId), eq(clientAccess.email, email))).limit(1)
    if (existing) throw new Error('Ese correo ya tiene acceso habilitado en este workspace.')
    await db.insert(clientAccess).values({ id, workspaceId, clientId, email })
  } else if (kind === 'product') {
    const code = valueOf(form, 'code')
    const name = valueOf(form, 'name')
    if (!code || !name) throw new Error('Escaneá un código y completá el nombre del producto.')
    const [existing] = await db.select({ id: products.id }).from(products).where(and(eq(products.workspaceId, workspaceId), eq(products.code, code))).limit(1)
    if (existing) throw new Error('Ese código ya pertenece a otro producto de este inventario.')
    await db.insert(products).values({
      id, workspaceId, createdBy: userId, code, name,
      brand: valueOf(form, 'brand') || null,
      category: valueOf(form, 'category') || 'General',
      unit: valueOf(form, 'unit') || 'unidad',
      stock: Math.max(0, Math.trunc(Number(valueOf(form, 'stock')) || 0)),
      minimumStock: Math.max(0, Math.trunc(Number(valueOf(form, 'minimumStock')) || 0)),
      source: valueOf(form, 'source') || 'manual',
    })
  } else {
    throw new Error('Tipo de registro no reconocido.')
  }
  revalidatePath('/')
  return { ok: true }
}

export async function updateDealStage(id: string, stage: string) {
  const { userId, workspaceId } = await getWorkspaceContext()
  const validStages = ['Nuevo', 'Contactado', 'Calificado', 'Reunión', 'Propuesta enviada', 'Negociación', 'Ganado', 'Perdido']
  if (!validStages.includes(stage)) throw new Error('Etapa no válida.')
  await db.transaction(async (tx) => {
    const [deal] = await tx.select().from(deals).where(and(eq(deals.id, id), eq(deals.workspaceId, workspaceId))).limit(1)
    if (!deal) throw new Error('No encontramos esa oportunidad.')
    await tx.update(deals).set({ stage }).where(and(eq(deals.id, id), eq(deals.workspaceId, workspaceId)))
    if (stage !== 'Ganado' || deal.stage === 'Ganado') return

    const clientFilters = [eq(clients.workspaceId, workspaceId), eq(clients.name, deal.clientName)]
    if (deal.company) clientFilters.push(eq(clients.company, deal.company))
    let [client] = await tx.select().from(clients).where(and(...clientFilters)).limit(1)
    if (!client) {
      const clientId = crypto.randomUUID()
      await tx.insert(clients).values({
        id: clientId,
        workspaceId,
        createdBy: userId,
        name: deal.clientName,
        company: deal.company,
        email: deal.email,
      })
      ;[client] = await tx.select().from(clients).where(eq(clients.id, clientId)).limit(1)
    }

    let [existingProject] = await tx.select({ id: projects.id }).from(projects).where(and(
      eq(projects.workspaceId, workspaceId),
      eq(projects.clientName, deal.clientName),
      eq(projects.name, deal.service),
    )).limit(1)
    if (!existingProject) {
      const projectId = crypto.randomUUID()
      await tx.insert(projects).values({
        id: projectId,
        workspaceId,
        createdBy: userId,
        clientId: client?.id ?? null,
        clientName: deal.clientName,
        name: deal.service,
        description: 'Proyecto creado desde una oportunidad comercial ganada.',
        owner: deal.owner,
        budget: deal.value,
      })
      existingProject = { id: projectId }
    }
    const contractTitle = `Servicios · ${deal.service}`
    const [existingContract] = await tx.select({ id: contracts.id }).from(contracts).where(and(
      eq(contracts.workspaceId, workspaceId),
      eq(contracts.clientName, client?.company || deal.clientName),
      eq(contracts.title, contractTitle),
    )).limit(1)
    if (!existingContract) {
      await tx.insert(contracts).values({
        id: crypto.randomUUID(),
        workspaceId,
        createdBy: userId,
        clientId: client?.id ?? null,
        clientName: client?.company || deal.clientName,
        projectId: existingProject.id,
        number: `CTR-${Date.now().toString().slice(-6)}`,
        title: contractTitle,
        amount: deal.value,
        status: 'Pendiente de firma',
      })
      await tx.insert(invoices).values({
        id: crypto.randomUUID(),
        workspaceId,
        createdBy: userId,
        clientName: client?.company || deal.clientName,
        description: `Ingreso previsto · ${deal.service}`,
        amount: deal.value,
      })
    }
  })
  revalidatePath('/')
}

export async function updateInvoiceStatus(id: string, status: string) {
  const { workspaceId } = await getWorkspaceContext()
  if (!['Pendiente', 'Pagada', 'Vencida'].includes(status)) throw new Error('Estado no válido.')
  await db.update(invoices).set({ status }).where(and(eq(invoices.id, id), eq(invoices.workspaceId, workspaceId)))
  revalidatePath('/')
}

export async function updateTaskStatus(id: string, status: string) {
  const { workspaceId } = await getWorkspaceContext()
  if (!['Pendiente', 'En curso', 'Bloqueada', 'Completada'].includes(status)) throw new Error('Estado de tarea no válido.')
  await db.update(projectTasks).set({ status }).where(and(eq(projectTasks.id, id), eq(projectTasks.workspaceId, workspaceId)))
  revalidatePath('/')
}

export async function findProductByCode(code: string) {
  const { workspaceId } = await getWorkspaceContext()
  await ensureInventorySchema()
  const normalizedCode = code.trim()
  if (!normalizedCode) throw new Error('Ingresá un código válido.')
  const [existing] = await db.select().from(products).where(and(eq(products.workspaceId, workspaceId), eq(products.code, normalizedCode))).limit(1)
  if (existing) return { product: existing, suggestion: null }

  const response = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(normalizedCode)}.json?fields=code,product_name,brands,categories,quantity`, {
    headers: { 'User-Agent': 'NexoraOS/1.0 (inventory integration)' },
    cache: 'no-store',
  })
  if (!response.ok) throw new Error('No pudimos consultar el catálogo de productos. Podés cargarlo manualmente.')
  const payload = await response.json() as { status?: number; product?: { product_name?: string; brands?: string; categories?: string; quantity?: string } }
  if (!payload.status || !payload.product) return { product: null, suggestion: null }
  return {
    product: null,
    suggestion: {
      code: normalizedCode,
      name: payload.product.product_name || '',
      brand: payload.product.brands || '',
      category: payload.product.categories?.split(',')[0]?.trim() || 'General',
      source: 'Open Food Facts',
    },
  }
}

export async function updateProductStock(id: string, delta: number) {
  const { workspaceId } = await getWorkspaceContext()
  await ensureInventorySchema()
  const [product] = await db.select().from(products).where(and(eq(products.id, id), eq(products.workspaceId, workspaceId))).limit(1)
  if (!product) throw new Error('No encontramos ese producto.')
  const quantity = Math.trunc(delta)
  if (!Number.isFinite(quantity) || quantity === 0) throw new Error('Ingresá una cantidad distinta de cero.')
  const stock = product.stock + quantity
  if (stock < 0) throw new Error('El stock no puede quedar negativo.')
  await db.update(products).set({ stock, updatedAt: new Date() }).where(and(eq(products.id, id), eq(products.workspaceId, workspaceId)))
  revalidatePath('/')
}

export async function importProducts(rows: Record<string, unknown>[]) {
  const { userId, workspaceId } = await getWorkspaceContext()
  await ensureInventorySchema()
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('El archivo no contiene productos.')
  if (rows.length > 5000) throw new Error('Importá como máximo 5.000 productos por archivo.')

  const normalized = rows.map((row, index) => {
    const read = (names: string[]) => {
      for (const name of names) {
        const value = Object.entries(row).find(([key]) => key.trim().toLocaleLowerCase('es-AR') === name)?.[1]
        if (typeof value === 'string' && value.trim()) return value.trim()
        if (typeof value === 'number') return String(value)
      }
      return ''
    }
    const code = read(['codigo', 'código', 'barcode', 'codigo de barras', 'código de barras'])
    const name = read(['nombre', 'producto', 'descripcion', 'descripción'])
    if (!code || !name) throw new Error(`La fila ${index + 2} debe incluir código y nombre.`)
    const stock = Number(read(['stock', 'cantidad', 'existencia']))
    const minimumStock = Number(read(['stock minimo', 'stock mínimo', 'minimo', 'mínimo']))
    if (!Number.isInteger(stock) || stock < 0) throw new Error(`La fila ${index + 2} tiene un stock inválido.`)
    return {
      code,
      name,
      brand: read(['marca', 'brand']) || null,
      category: read(['categoria', 'categoría', 'rubro']) || 'General',
      unit: read(['unidad', 'unit']) || 'unidad',
      stock,
      minimumStock: Number.isInteger(minimumStock) && minimumStock >= 0 ? minimumStock : 0,
      source: read(['origen', 'source']) || 'Excel/CSV',
    }
  })

  let created = 0
  let updated = 0
  await db.transaction(async (tx) => {
    for (const item of normalized) {
      const [existing] = await tx.select({ id: products.id }).from(products).where(and(
        eq(products.workspaceId, workspaceId),
        eq(products.code, item.code),
      )).limit(1)
      if (existing) {
        await tx.update(products).set({
          name: item.name,
          brand: item.brand,
          category: item.category,
          unit: item.unit,
          stock: item.stock,
          minimumStock: item.minimumStock,
          source: item.source,
          updatedAt: new Date(),
        }).where(and(eq(products.id, existing.id), eq(products.workspaceId, workspaceId)))
        updated++
      } else {
        await tx.insert(products).values({
          id: crypto.randomUUID(),
          workspaceId,
          createdBy: userId,
          ...item,
        })
        created++
      }
    }
  })
  revalidatePath('/')
  return { created, updated, total: normalized.length }
}

export async function updateLeaveRequestStatus(id: string, status: string) {
  const context = await requireTeamManager()
  if (!['Aprobada', 'Rechazada'].includes(status)) throw new Error('Estado de licencia no válido.')
  await db.update(leaveRequests).set({ status, reviewedBy: context.userId, reviewedAt: new Date() }).where(and(
    eq(leaveRequests.id, id),
    eq(leaveRequests.workspaceId, context.workspaceId),
    eq(leaveRequests.status, 'Pendiente'),
  ))
  revalidatePath('/')
}
