import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getWorkspaceData } from '@/app/actions/erp'
import { NexoraShell } from '@/components/nexora-shell'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { clientAccess } from '@/lib/db/schema'
import { and, eq } from 'drizzle-orm'

export default async function HomePage() {
  if (process.env.NODE_ENV === 'development' && !process.env.DATABASE_URL) {
    const today = new Date()
    const monthlyRevenue = Array.from({ length: 6 }, (_, index) => {
      const monthDate = new Date(today.getFullYear(), today.getMonth() - 5 + index, 1)
      return {
        month: monthDate.toLocaleDateString('es-AR', { month: 'short' }).replace('.', ''),
        total: [320000, 460000, 390000, 610000, 540000, 780000][index],
      }
    })
    const demoData = {
      user: { name: 'Equipo Nexora', email: 'demo@nexora.local' },
      clients: [], deals: [], projects: [], tickets: [], invoices: [], employees: [],
      leaveRequests: [], expenses: [], vendors: [], assets: [], developments: [],
      budgets: [], projectTasks: [], quotations: [], contracts: [], clientAccess: [],
      portalRequests: [], products: [], canManageTeam: false,
      metrics: {
        clientCount: 24, activeProjects: 8, openTickets: 3, pipeline: 12500000,
        collected: 3870000, receivables: 2100000, expenses: 1460000,
        operatingResult: 2410000, monthlyRevenue,
      },
    } as unknown as Awaited<ReturnType<typeof getWorkspaceData>>

    return <>
      <div role="status" style={{ background: '#fff7e6', borderBottom: '1px solid #f0d9a8', color: '#73531b', fontSize: 13, padding: '10px 20px', textAlign: 'center' }}>
        Vista de demostración: datos de ejemplo, sin base de datos conectada. Los cambios no se guardan.
      </div>
      <NexoraShell initialData={demoData} />
    </>
  }

  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  const [portalAccess] = await db.select({ id: clientAccess.id }).from(clientAccess).where(and(
    eq(clientAccess.email, session.user.email.toLowerCase()),
    eq(clientAccess.status, 'Habilitado'),
  )).limit(1)
  if (portalAccess) redirect('/portal')
  const data = await getWorkspaceData()
  return <NexoraShell initialData={data} />
}
