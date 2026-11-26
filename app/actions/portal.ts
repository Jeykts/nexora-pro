'use server'

import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { clientAccess, clients, contracts, invoices, portalRequests, projects, quotations, tickets } from '@/lib/db/schema'
import { and, desc, eq, or } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'

async function getPortalContext() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error('Iniciá sesión para acceder al portal.')

  const [access] = await db.select().from(clientAccess).where(and(
    eq(clientAccess.email, session.user.email.toLowerCase()),
    eq(clientAccess.status, 'Habilitado'),
  )).limit(1)
  if (!access) throw new Error('Tu cuenta no tiene un portal de cliente habilitado.')
  if (!access.userId) {
    await db.update(clientAccess).set({ userId: session.user.id }).where(and(
      eq(clientAccess.id, access.id),
      eq(clientAccess.email, session.user.email.toLowerCase()),
    ))
  } else if (access.userId !== session.user.id) {
    throw new Error('Esta habilitación pertenece a otra cuenta.')
  }

  const [client] = await db.select().from(clients).where(and(
    eq(clients.id, access.clientId),
    eq(clients.workspaceId, access.workspaceId),
  )).limit(1)
  if (!client) throw new Error('No encontramos el cliente asociado.')
  return { session: session.user, access, client }
}

export async function getPortalData() {
  const { session, client, access } = await getPortalContext()
  const names = [client.name, client.company].filter((value): value is string => Boolean(value))
  const [projectRows, contractRows, invoiceRows, ticketRows, requestRows, quotationRows] = await Promise.all([
    db.select().from(projects).where(and(eq(projects.workspaceId, access.workspaceId), or(eq(projects.clientId, client.id), ...names.map((name) => eq(projects.clientName, name))))).orderBy(desc(projects.createdAt)),
    db.select().from(contracts).where(and(eq(contracts.workspaceId, access.workspaceId), eq(contracts.clientId, client.id))).orderBy(desc(contracts.createdAt)),
    db.select().from(invoices).where(and(eq(invoices.workspaceId, access.workspaceId), or(...names.map((name) => eq(invoices.clientName, name))))).orderBy(desc(invoices.createdAt)),
    db.select().from(tickets).where(and(eq(tickets.workspaceId, access.workspaceId), or(...names.map((name) => eq(tickets.clientName, name))))).orderBy(desc(tickets.createdAt)),
    db.select().from(portalRequests).where(and(eq(portalRequests.workspaceId, access.workspaceId), eq(portalRequests.clientId, client.id))).orderBy(desc(portalRequests.createdAt)),
    db.select().from(quotations).where(and(eq(quotations.workspaceId, access.workspaceId), or(...names.map((name) => eq(quotations.clientName, name)), ...names.map((name) => eq(quotations.company, name))))).orderBy(desc(quotations.createdAt)),
  ])
  return { user: session, client, projects: projectRows, contracts: contractRows, invoices: invoiceRows, tickets: ticketRows, requests: requestRows, quotations: quotationRows }
}

export async function createPortalRequest(form: Record<string, unknown>) {
  const { access, client } = await getPortalContext()
  const type = typeof form.type === 'string' ? form.type : ''
  const title = typeof form.title === 'string' ? form.title.trim() : ''
  const description = typeof form.description === 'string' ? form.description.trim() : ''
  const projectId = typeof form.projectId === 'string' ? form.projectId : ''
  if (!['Cambio solicitado', 'Comprobante de pago', 'Consulta'].includes(type) || !title || !description) throw new Error('Completá el tipo, asunto y detalle.')
  if (projectId) {
    const [project] = await db.select({ id: projects.id }).from(projects).where(and(
      eq(projects.id, projectId),
      eq(projects.workspaceId, access.workspaceId),
      or(eq(projects.clientId, client.id), eq(projects.clientName, client.name), eq(projects.clientName, client.company || client.name)),
    )).limit(1)
    if (!project) throw new Error('El proyecto seleccionado no pertenece a tu cuenta.')
  }
  await db.insert(portalRequests).values({
    id: crypto.randomUUID(),
    workspaceId: access.workspaceId,
    clientId: client.id,
    projectId: projectId || null,
    type,
    title,
    description,
    attachmentReference: typeof form.attachmentReference === 'string' ? form.attachmentReference.trim() || null : null,
  })
  revalidatePath('/portal')
}
