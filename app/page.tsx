import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getWorkspaceData } from '@/app/actions/erp'
import { NexoraShell } from '@/components/nexora-shell'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { clientAccess } from '@/lib/db/schema'
import { and, eq } from 'drizzle-orm'

export default async function HomePage() {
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
