import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getPortalData } from '@/app/actions/portal'
import { ClientPortal } from '@/components/client-portal'
import { auth } from '@/lib/auth'

export default async function PortalPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in?portal=1')
  const data = await getPortalData()
  return <ClientPortal initialData={data} />
}
