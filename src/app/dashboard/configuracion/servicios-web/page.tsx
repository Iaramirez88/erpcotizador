import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { resolveUserIdFromSession } from '@/lib/session-user'
import { getWebsiteServicesAccessForUser, hasWebsiteBuilderPagesForEmpresa } from '@/lib/website-services'
import { ErpPageHero } from '@/components/dashboard/erp-page-chrome'
import WebsiteServicesClient from './website-services-client'
import WebsiteServicesModuleTabs from './website-services-module-tabs'
import { WebsiteServicesDialogProvider } from './website-services-dialog-context'
import WebsiteServicesNewServiceButton from './website-services-new-service-button'

export const runtime = 'nodejs'

export default async function WebsiteServicesPage() {
  const session = await auth()
  if (!session?.user) redirect('/auth/login')

  const userId = await resolveUserIdFromSession(session)
  if (!userId) redirect('/dashboard')

  const access = await getWebsiteServicesAccessForUser(userId)
  if (!access.canAccess) {
    redirect('/dashboard')
  }
  const showBuilderTab = access.empresaId ? await hasWebsiteBuilderPagesForEmpresa(access.empresaId) : false

  return (
    <WebsiteServicesDialogProvider>
      <div className="space-y-4">
        <ErpPageHero
          breadcrumbs={[
            { label: 'Inicio', href: '/dashboard' },
            { label: 'Configuración', href: '/dashboard/configuracion/empresa' },
            { label: 'Sitios web' },
          ]}
          title="Sitios web"
          titleActions={<WebsiteServicesNewServiceButton />}
          description="Gestiona servicios vendidos, renovaciones, accesos y seguimiento operativo de sitios y componentes web desde una sola vista."
        />

        <WebsiteServicesModuleTabs showBuilderTab={showBuilderTab} />
        <WebsiteServicesClient />
      </div>
    </WebsiteServicesDialogProvider>
  )
}