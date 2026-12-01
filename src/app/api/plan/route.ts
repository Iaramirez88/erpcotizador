import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { getDefaultPlanTier } from '@/lib/plans'
import { resolvePaywallState } from '@/lib/plan-access'
import type { ModuleKey } from '@prisma/client'
import { getPlanModulePriceRows } from '@/lib/plan-module-prices'
import { getCommercialPriceRows } from '@/lib/commercial-price-settings'
import { getManagedPlanByTier, getManagedPlans } from '@/lib/managed-plans'
import { getEmpresaStorageUsageSummary } from '@/lib/empresa-storage'
import { getPlanUsageSummary } from '@/lib/plan-limits'
import { isSuperAdminEmail } from '@/lib/super-admin'

export const runtime = 'nodejs'

function parseQuotedModules(value: unknown): ModuleKey[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is ModuleKey => typeof item === 'string')
}

export async function GET() {
  try {
    const session = await auth()
    if (!session) return NextResponse.json({ ok: false, error: 'No autorizado' }, { status: 401 })

    const userId = session.user.id
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { empresaId: true, email: true },
    })
    const isSystemSuperAdmin = isSuperAdminEmail(user?.email)

    const empresa = user?.empresaId
      ? await prisma.empresa.findUnique({
          where: { id: user.empresaId },
          select: {
            nit: true,
            registrationCodeHash: true,
            planTier: true,
            billingCycle: true,
            planValidUntil: true,
            trialTier: true,
            trialStartedAt: true,
            trialValidUntil: true,
          },
        })
      : null

    const invoices = user?.empresaId
      ? await prisma.billingInvoice.findMany({
          where: { empresaId: user.empresaId },
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: {
            id: true,
            provider: true,
            status: true,
            planTier: true,
            billingCycle: true,
            currency: true,
            amountCOP: true,
            discountPct: true,
            externalReference: true,
            boldCheckoutUrl: true,
            boldPaymentId: true,
            paymentMethod: true,
            quotedModulesJson: true,
            expiresAt: true,
            paidAt: true,
            createdAt: true,
          },
        })
      : []

    const lastInvoice = invoices[0] ?? null
    const [modulePrices, commercialPrices] = await Promise.all([
      getPlanModulePriceRows(),
      getCommercialPriceRows(),
    ])

    const paywall = empresa
      ? resolvePaywallState(empresa, new Date())
      : null
    const effectivePaywall = isSystemSuperAdmin && paywall
      ? {
          ...paywall,
          show: false,
          blocking: false,
          reason: 'NONE' as const,
          trial: {
            ...paywall.trial,
            isActive: false,
            isExpired: false,
            daysLeft: null,
          },
        }
      : paywall

    const resolvedTier = effectivePaywall?.effectiveTier ?? empresa?.planTier ?? getDefaultPlanTier()
    const [plan, allPlans, storageUsage, planUsage] = await Promise.all([
      getManagedPlanByTier(resolvedTier),
      getManagedPlans(),
      user?.empresaId ? getEmpresaStorageUsageSummary({ empresaId: user.empresaId }) : Promise.resolve(null),
      user?.empresaId ? getPlanUsageSummary(user.empresaId) : Promise.resolve(null),
    ])

    return NextResponse.json({
      ok: true,
      current: plan,
      effective: effectivePaywall
        ? {
            planTier: effectivePaywall.effectiveTier,
            paywall: {
              show: effectivePaywall.show,
              blocking: effectivePaywall.blocking,
              reason: effectivePaywall.reason,
            },
            trial: {
              tier: effectivePaywall.trial.tier,
              startedAt: effectivePaywall.trial.startedAt ? effectivePaywall.trial.startedAt.toISOString() : null,
              validUntil: effectivePaywall.trial.validUntil ? effectivePaywall.trial.validUntil.toISOString() : null,
              isActive: effectivePaywall.trial.isActive,
              isExpired: effectivePaywall.trial.isExpired,
              daysLeft: effectivePaywall.trial.daysLeft,
            },
          }
        : null,
      empresa: empresa
        ? {
            planTier: empresa.planTier,
            billingCycle: empresa.billingCycle,
            planValidUntil: empresa.planValidUntil ? empresa.planValidUntil.toISOString() : null,
            trialTier: empresa.trialTier,
            trialStartedAt: empresa.trialStartedAt ? empresa.trialStartedAt.toISOString() : null,
            trialValidUntil: empresa.trialValidUntil ? empresa.trialValidUntil.toISOString() : null,
          }
        : null,
      lastInvoice: lastInvoice
        ? {
            id: lastInvoice.id,
            provider: lastInvoice.provider,
            status: lastInvoice.status,
            planTier: lastInvoice.planTier,
            billingCycle: lastInvoice.billingCycle,
            currency: lastInvoice.currency,
            amountCOP: lastInvoice.amountCOP,
            discountPct: lastInvoice.discountPct,
            externalReference: lastInvoice.externalReference,
            checkoutUrl: lastInvoice.boldCheckoutUrl,
            transactionId: lastInvoice.boldPaymentId,
            paymentMethod: lastInvoice.paymentMethod,
            quotedModules: parseQuotedModules(lastInvoice.quotedModulesJson),
            expiresAt: lastInvoice.expiresAt ? lastInvoice.expiresAt.toISOString() : null,
            paidAt: lastInvoice.paidAt ? lastInvoice.paidAt.toISOString() : null,
            createdAt: lastInvoice.createdAt.toISOString(),
          }
        : null,
      invoices: invoices.map((invoice) => ({
        id: invoice.id,
        provider: invoice.provider,
        status: invoice.status,
        planTier: invoice.planTier,
        billingCycle: invoice.billingCycle,
        currency: invoice.currency,
        amountCOP: invoice.amountCOP,
        discountPct: invoice.discountPct,
        externalReference: invoice.externalReference,
        checkoutUrl: invoice.boldCheckoutUrl,
        transactionId: invoice.boldPaymentId,
        paymentMethod: invoice.paymentMethod,
        quotedModules: parseQuotedModules(invoice.quotedModulesJson),
        expiresAt: invoice.expiresAt ? invoice.expiresAt.toISOString() : null,
        paidAt: invoice.paidAt ? invoice.paidAt.toISOString() : null,
        createdAt: invoice.createdAt.toISOString(),
      })),
      modulePrices,
      commercialPrices,
      all: allPlans,
        storageUsage,
        planUsage,
      devDefault: getDefaultPlanTier(),
    })
  } catch (error: unknown) {
    console.error('GET /api/plan error:', error)
    const msg = error instanceof Error ? error.message : 'Error inesperado'
    return NextResponse.json({ ok: false, error: msg }, { status: 500 })
  }
}
