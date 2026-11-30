/**
 * Layout del Dashboard
 * 
 * Incluye sidebar, navegación y estructura general
 */

import { auth } from "@/lib/auth"
import { cookies } from 'next/headers'
import { redirect } from "next/navigation"
import Sidebar from "@/components/dashboard/sidebar"
import { TourProvider } from "@/components/tour/tour-provider"
import PlanModuleGate from "@/components/dashboard/plan-module-gate"
import DashboardScopeGate from "@/components/dashboard/dashboard-scope-gate"
import OnboardingGate from "@/components/dashboard/onboarding-gate"
import RouteLoadingIndicator from "@/components/dashboard/route-loading-indicator"
import RouteLoadingStartListener from "@/components/dashboard/route-loading-start-listener"
import { getActiveSedeForUser, getEffectiveAccessMap, NAV_MODULES } from "@/lib/rbac"
import { resolveUserIdFromSession } from "@/lib/session-user"
import { prisma } from "@/lib/prisma"
import { isSuperAdminEmail } from "@/lib/super-admin"
import { isPlanOwnerForEmpresa } from "@/lib/plan-owner"
import { getWebsiteServicesAccessForUser } from "@/lib/website-services"
import DashboardDeferredWidgets from "@/components/dashboard/dashboard-deferred-widgets"
import RetentionNoticeBanner, { type RetentionNoticeBannerProps } from '@/components/dashboard/retention-notice-banner'
import { RETENTION_DISMISS_COOKIE, resolveAccountRetention, retentionDismissValue } from '@/lib/retention-policy'
import { getFreeTrialDays } from '@/lib/free-trial-setting'
import DashboardPermissionBoundary from '@/components/dashboard/dashboard-permission-boundary'
import { DashboardAccessProvider } from '@/components/dashboard/dashboard-access-context'
import { buildAllowedDashboardHrefsForUser, buildAllowedDashboardPermissionKeysForUser, getAllowedModulesFromDashboardHrefs } from '@/lib/dashboard-access'
import { isCompanyIntelligenceEnabledForEmpresa } from '@/lib/company-intelligence'
import { ensureDefaultAdminAccessForUserIfMissing } from '@/lib/company-preset-sync'
import { getBackupAccess } from '@/lib/empresa-backups'
import { nominaHref } from '@/lib/nomina-routes'
import { EXTERNAL_DASHBOARD_SCOPE_COOKIE, intersectDashboardHrefsWithExternalScope } from '@/lib/external-dashboard-scope'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Proteger todas las rutas del dashboard
  const session = await auth()
  
  if (!session || !session.user) {
    redirect("/auth/login")
  }

  // Cuenta suspendida por el propio usuario: bloquea el acceso hasta reactivarla.
  if (session.user.suspended) {
    redirect("/auth/login")
  }

  const cookieStore = await cookies()
  const externalDashboardScope = cookieStore.get(EXTERNAL_DASHBOARD_SCOPE_COOKIE)?.value ?? null
  const retentionDismissedOn = cookieStore.get(RETENTION_DISMISS_COOKIE)?.value ?? null
  const retentionDismissedToday = retentionDismissedOn === retentionDismissValue()

  const userId = await resolveUserIdFromSession(session)
  let allowedModules: string[] | null = null
  let allowedNavHrefs: string[] | null = null
  let allowedPermissionKeys: string[] | null = null
  let canManageBilling = false
  let canAccessWebsiteServices = false
  let canAccessBackups = false
  let intelligenceEnabled = false
  let canAccessTeamChat = false
  let canAccessCrmChat = false
  let canAccessPayrollAdmin = false
  let hasPayrollPortal = false
  let retentionNotice: RetentionNoticeBannerProps | null = null
  try {
    if (userId) {
      const [sede, layoutUser, websiteServicesAccess] = await Promise.all([
        getActiveSedeForUser(userId),
        prisma.user.findUnique({
          where: { id: userId },
          select: {
            id: true,
            email: true,
            empresaId: true,
            createdAt: true,
            lastLoginAt: true,
            empresa: { select: { planValidUntil: true, trialValidUntil: true } },
          },
        }),
        getWebsiteServicesAccessForUser(userId),
      ])
      if (layoutUser?.empresaId) {
        await ensureDefaultAdminAccessForUserIfMissing({
          empresaId: layoutUser.empresaId,
          userId,
        })
      }
      const access = await getEffectiveAccessMap({ userId, sedeId: sede.id, modules: NAV_MODULES })
      allowedModules = NAV_MODULES.filter((m) => (access[m] ?? 'NONE') !== 'NONE')
      const [nextAllowedNavHrefs, permissionKeys] = await Promise.all([
        buildAllowedDashboardHrefsForUser({
          userId,
          empresaId: sede.empresaId,
          sedeId: sede.id,
        }),
        buildAllowedDashboardPermissionKeysForUser({
          userId,
          empresaId: sede.empresaId,
          sedeId: sede.id,
        }),
      ])
      allowedNavHrefs = nextAllowedNavHrefs
      allowedPermissionKeys = permissionKeys
      canAccessTeamChat = permissionKeys.includes('OPERACIONES.INTERNAL_CHAT')
      canAccessCrmChat = permissionKeys.includes('OPERACIONES.GLOBAL_CHAT_CRM')
      allowedModules = Array.from(new Set([...allowedModules, ...getAllowedModulesFromDashboardHrefs(allowedNavHrefs)]))
      canAccessWebsiteServices = websiteServicesAccess.canAccess
      canAccessPayrollAdmin = allowedNavHrefs.includes(nominaHref())

      if (layoutUser?.empresaId) {
        const payrollPortalEmployee = await prisma.payrollEmployee.findFirst({
          where: layoutUser.email
            ? { empresaId: layoutUser.empresaId, OR: [{ userId }, { personalEmail: layoutUser.email }] }
            : { empresaId: layoutUser.empresaId, OR: [{ userId }] },
          select: { id: true },
        })

        hasPayrollPortal = Boolean(payrollPortalEmployee?.id)
        if (hasPayrollPortal) {
          allowedNavHrefs = Array.from(new Set([...(allowedNavHrefs ?? []), nominaHref('portal-empleado')]))
        }
      }

      const [backupAccess, nextIntelligenceEnabled] = await Promise.all([
        getBackupAccess({ empresaId: sede.empresaId, userId }),
        isCompanyIntelligenceEnabledForEmpresa(sede.empresaId),
      ])
      canAccessBackups = backupAccess.canExport || backupAccess.canImport
      intelligenceEnabled = nextIntelligenceEnabled
      if (!intelligenceEnabled) {
        allowedNavHrefs = allowedNavHrefs.filter((href) => href !== '/dashboard/inteligencia')
      }

      allowedNavHrefs = intersectDashboardHrefsWithExternalScope({
        hrefs: allowedNavHrefs,
        scope: externalDashboardScope,
      })

      const isSystemSuperAdmin = isSuperAdminEmail(layoutUser?.email)
      const isPlanOwner = Boolean(
        layoutUser?.empresaId && layoutUser.id
          ? await isPlanOwnerForEmpresa({ empresaId: layoutUser.empresaId, userId: layoutUser.id })
          : false
      )
      canManageBilling = isSystemSuperAdmin || isPlanOwner

      // Aviso de retención: licencia vencida, trial terminado o inactividad cercana al borrado.
      if (layoutUser) {
        const retention = resolveAccountRetention({
          createdAt: layoutUser.createdAt,
          lastLoginAt: layoutUser.lastLoginAt,
          isSuperAdmin: isSystemSuperAdmin,
          planValidUntil: layoutUser.empresa?.planValidUntil ?? null,
          trialValidUntil: layoutUser.empresa?.trialValidUntil ?? null,
        })
        retentionNotice = {
          stage: retention.stage,
          lastActivityAt: retention.lastActivityAt.toISOString(),
          deletionAt: retention.deletionAt ? retention.deletionAt.toISOString() : null,
          licenseExpiredAt: retention.licenseExpiredAt ? retention.licenseExpiredAt.toISOString() : null,
          trialExpiredAt: retention.trialExpiredAt ? retention.trialExpiredAt.toISOString() : null,
          canManageBilling,
          trialDays: await getFreeTrialDays(),
        }
      }
    }
  } catch {
    allowedModules = null
  }

  const user = {
    name: session.user.name ?? null,
    email: session.user.email ?? null,
    role: session.user.role,
    image: session.user.image ?? null,
    isImpersonating: Boolean(session.user.isImpersonating),
    impersonatedByName: session.user.impersonatedByName ?? null,
    impersonatedByEmail: session.user.impersonatedByEmail ?? null,
    allowedModules,
    allowedNavHrefs,
    canAccessPayrollAdmin,
    hasPayrollPortal,
    payrollEntryHref: !canAccessPayrollAdmin && hasPayrollPortal ? nominaHref('portal-empleado') : nominaHref(),
    canManageBilling,
    canAccessWebsiteServices,
    canAccessBackups,
    intelligenceEnabled,
    isSuperAdmin: isSuperAdminEmail(session.user.email),
  }

  return (
    <TourProvider>
      <PlanModuleGate />
      <DashboardScopeGate />
      <OnboardingGate />
      <RouteLoadingStartListener />
      <DashboardAccessProvider
        value={{
          allowedNavHrefs,
          allowedPermissionKeys,
          canAccessPayrollAdmin,
          hasPayrollPortal,
          payrollEntryHref: user.payrollEntryHref,
        }}
      >
        <div className="flex h-screen bg-background">
          {/* Sidebar */}
          <Sidebar user={user} />

          {/* Main Content */}
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Page Content */}
            <main className="erp-shell relative flex-1 overflow-y-auto bg-white px-1 pb-24 pt-0 dark:bg-[#08111f] sm:px-2 sm:pb-14 sm:pt-0 lg:px-2.5 lg:pb-14 lg:pt-0">
              <div className="erp-shell__content mx-auto flex w-full max-w-[1600px] flex-col gap-2.5 pt-1 sm:pt-2 lg:pt-2.5">
                <RouteLoadingIndicator />
                {retentionNotice && !retentionDismissedToday ? <RetentionNoticeBanner {...retentionNotice} /> : null}
                <DashboardPermissionBoundary allowedHrefs={allowedNavHrefs}>
                  {children}
                </DashboardPermissionBoundary>
              </div>
            </main>
          </div>
        </div>
      </DashboardAccessProvider>
      <DashboardDeferredWidgets userId={userId} user={user} canAccessTeamChat={canAccessTeamChat} canAccessCrmChat={canAccessCrmChat} />
    </TourProvider>
  )
}
