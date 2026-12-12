"use client"

import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { UsageMeter } from "@/components/ui/usage-meter"
import { Button } from "@/components/ui/button"
import { ErpPageHero } from '@/components/dashboard/erp-page-chrome'
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PlanCapacityPanel } from '@/components/dashboard/plan-capacity-panel'
import RetentionPolicyCard from '@/components/dashboard/retention-policy-card'
import type { ModuleKey } from '@prisma/client'
import { cn } from "@/lib/utils"
import { formatCOP, type BillingCycle, type PlanInfo, type PlanTier } from "@/lib/plans"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import { CreditCard, Download, Trash2 } from "lucide-react"
import {
  buildCommercialPricingSnapshot,
  buildCommercialSegmentMatrix,
  getHrPlanPricingSummaryFromCatalog,
  getSystemSuitePricingSummaryFromCatalog,
} from '@/lib/commercial-price-catalog'
import {
  MARKET_PRICING_BENCHMARKS,
  SGDIGITAL_PRICING_POSITIONING,
  TARGET_COMMERCIAL_SEGMENT,
  getPublicBenchmarkBandsCOP,
  getPublicBenchmarkScenariosCOP,
} from '@/lib/market-pricing-benchmarks'
import {
  buildPlanModuleCatalog,
  getModularPlanQuote,
  getDefaultEnabledModulesForPlan,
  getMinimumPlanTierForModules,
  PLAN_MODULE_CATALOG,
} from "@/lib/plan-catalog"

type ComparisonFeature = {
  label: string
  availability: Record<PlanTier, boolean | string>
}

type PlanDetails = {
  tagline: string
  forWho: string
  incluye: Array<{ title: string; items: string[] }>
  alcance: string[]
}

type PlanCatalogInfo = PlanInfo & {
  tagline?: string
  forWho?: string
  incluye?: Array<{ title: string; items: string[] }>
  alcance?: string[]
  storageLimitGb?: number | null
  active?: boolean
  displayOrder?: number
}

type PlanSectionTab = 'planes' | 'suite' | 'modulos' | 'rrhh' | 'almacenamiento' | 'consumo' | 'historial' | 'comparacion'

const PLAN_DETAILS: Record<PlanTier, PlanDetails> = {
  CRM: {
    tagline: 'CRM comercial dedicado',
    forWho: 'Para equipos que solo necesitan CRM y chat omnicanal.',
    incluye: [
      { title: 'CRM comercial', items: ['Leads', 'Oportunidades', 'Agenda', 'Tareas', 'Inbox omnicanal', 'Conversaciones internas'] },
      { title: 'Operación mínima', items: ['Dashboard', 'Configuración básica', 'Notificaciones'] },
    ],
    alcance: ['CRM y conversaciones', 'Sin ERP operativo', 'Mensual fijo'],
  },
  BASIC: {
    tagline: '“Ideal para comenzar”',
    forWho: 'Para emprendedores y equipos pequeños.',
    incluye: [
      { title: '📊 Centro de Control', items: ['Dashboard', 'Reportes (100)'] },
      { title: '💰 Comercial', items: ['Cotizador', 'Cotizaciones (300/mes)', 'Remisiones (100)', 'Clientes (500)'] },
      { title: '🏭 Operaciones', items: ['Órdenes de Trabajo (100)', 'Costos (sin límite)', 'Escaneos (sin límite)', 'Terminados (sin límite)'] },
      { title: '📦 Logística', items: ['Inventario', 'Proveedores (50)', 'Productos (200)'] },
      { title: '⚙️ Gestión', items: ['1 sede', '2 usuarios'] },
      { title: '🛠 Preferencias', items: ['Mi perfil', 'Notificaciones'] },
    ],
    alcance: ['1 sede', '2 usuarios', '500 clientes', '300 cotizaciones / mes', 'Costos, Escaneos y Terminados sin límite'],
  },
  MEDIO: {
    tagline: 'Operacion estable y escalable',
    forWho: 'Para empresas que ya necesitan POS, inventario y compras sin llegar a full.',
    incluye: [
      { title: 'Incluye todo el Básico +', items: ['Inventario', 'POS', 'Compras', 'Traslados', 'Proveedores ampliados'] },
      { title: 'Capacidad', items: ['3 sedes', '5 usuarios', '2.500 clientes', '1.500 cotizaciones / mes'] },
    ],
    alcance: ['3 sedes', '5 usuarios', '2.500 clientes', '1.500 cotizaciones / mes'],
  },
  INTERMEDIO: {
    tagline: '“Control real de la empresa”',
    forWho: 'Para equipos en crecimiento.',
    incluye: [
      { title: 'Incluye todo el Básico +', items: [] },
      { title: '📊 Centro de Control', items: ['Reportes ilimitados'] },
      { title: '💰 Comercial', items: ['POS', 'Remisiones ilimitadas', 'Facturación', 'Cotizaciones (5.000/mes)', 'Clientes (8.000)'] },
      { title: '🏭 Operaciones', items: ['Órdenes de Trabajo ilimitadas', 'Costos, Escaneos y Terminados ilimitados'] },
      { title: '📦 Logística', items: ['Inventario', 'Proveedores ilimitados', 'Productos ilimitados', 'Compras', 'Traslados', 'Desperdicios'] },
      { title: '⚙️ Gestión', items: ['6 sedes', '10 usuarios'] },
      { title: '🛠 Preferencias', items: ['Mi perfil', 'Notificaciones', 'Usuarios'] },
    ],
    alcance: ['6 sedes', '10 usuarios', '8.000 clientes', '5.000 cotizaciones / mes'],
  },
  FULL: {
    tagline: '“Escala sin límites”',
    forWho: 'Para empresas con operación completa.',
    incluye: [
      { title: 'Incluye todo +', items: [] },
      { title: '⚙️ Gestión', items: ['Permisos', 'Empresa', 'Plan', 'Usuarios ilimitados', 'Sedes ilimitadas'] },
      { title: 'CRM', items: ['CRM omnicanal completo', 'Agenda', 'Tareas', 'Integraciones', 'Conversaciones'] },
      { title: '🛠 Preferencias', items: ['Personalizar menú', 'Configuración', 'Ayuda'] },
      { title: '📊 Centro de Control', items: ['KPIs por sede', 'Reportes avanzados'] },
      { title: '💰 Comercial', items: ['Todo ilimitado'] },
      { title: '🏭 Operaciones', items: ['Todo ilimitado'] },
      { title: '📦 Logística', items: ['Todo ilimitado'] },
    ],
    alcance: ['Sedes ilimitadas', 'Usuarios ilimitados', 'Clientes ilimitados', 'Cotizaciones ilimitadas'],
  },
}

const PLAN_COMPARISON: ComparisonFeature[] = [
  {
    label: 'Dashboard y configuracion basica',
    availability: { CRM: true, BASIC: true, MEDIO: true, INTERMEDIO: true, FULL: true },
  },
  {
    label: 'Cotizador, cotizaciones y remisiones',
    availability: { CRM: false, BASIC: true, MEDIO: true, INTERMEDIO: true, FULL: true },
  },
  {
    label: 'Inventario, compras y proveedores',
    availability: { CRM: false, BASIC: false, MEDIO: true, INTERMEDIO: true, FULL: true },
  },
  {
    label: 'POS y facturacion',
    availability: { CRM: false, BASIC: false, MEDIO: true, INTERMEDIO: true, FULL: true },
  },
  {
    label: 'Contabilidad',
    availability: { CRM: false, BASIC: false, MEDIO: false, INTERMEDIO: true, FULL: true },
  },
  {
    label: 'CRM omnicanal',
    availability: { CRM: true, BASIC: false, MEDIO: false, INTERMEDIO: false, FULL: true },
  },
  {
    label: 'Agenda, tareas y conversaciones',
    availability: { CRM: true, BASIC: false, MEDIO: false, INTERMEDIO: false, FULL: true },
  },
  {
    label: 'Sedes',
    availability: { CRM: '1', BASIC: '1', MEDIO: '2', INTERMEDIO: '5', FULL: 'Ilimitadas' },
  },
  {
    label: 'Usuarios',
    availability: { CRM: '3', BASIC: '2', MEDIO: '5', INTERMEDIO: '12', FULL: 'Ilimitados' },
  },
]

const USER_PLAN_ORDER: PlanTier[] = ['BASIC', 'MEDIO', 'INTERMEDIO', 'FULL']

const USER_PLAN_PROGRESSIVE_COPY: Partial<Record<PlanTier, string>> = {
  BASIC: 'Organiza y controla tu empresa desde un solo lugar.',
  MEDIO: 'Conecta tus equipos, automatiza procesos y multiplica tus oportunidades comerciales.',
  INTERMEDIO: 'Integra toda tu operación y gestiona tu empresa a gran escala.',
  FULL: 'Sin límites. Todas las funcionalidades habilitadas bajo acuerdo directo.',
}

function cleanPlanGroupTitle(value: string) {
  return value.replace(/^[^\p{L}\p{N}]+\s*/u, '').trim()
}

type PlanApiResponse =
  | {
      ok: true
      current: PlanCatalogInfo
      effective?:
        | {
            planTier: PlanTier
            paywall: { show: boolean; blocking: boolean; reason: string }
            trial: {
              tier: PlanTier | null
              startedAt: string | null
              validUntil: string | null
              isActive: boolean
              isExpired: boolean
              daysLeft: number | null
            }
          }
        | null
      empresa: {
        planTier: PlanTier
        billingCycle: BillingCycle
        planValidUntil: string | null
        trialTier?: PlanTier | null
        trialStartedAt?: string | null
        trialValidUntil?: string | null
      } | null
      lastInvoice: LastInvoice | null
      invoices: LastInvoice[]
      modulePrices: Array<{ module: ModuleKey; priceCOP: number }>
      commercialPrices: Array<{ code: string; priceCOP: number }>
      all: PlanCatalogInfo[]
      storageUsage: {
        totalBytes: number
        usedBytes: number
        freeBytes: number
        filesCount: number
        foldersCount: number
        lastUploadedAt: string | null
        breakdown: {
          crm: number
          uploads: number
          scans: number
          backups: number
          s3: number
        } | null
      } | null
      planUsage: {
        planTier: PlanTier
        meters: Array<{ key: string; label: string; current: number; max: number | null; unit: string; monthly: boolean }>
      } | null
      devDefault: PlanTier
    }
  | {
      ok?: false
      error?: string
    }

type CreateBoldLinkResponse =
  | { ok: true; url: string }
  | { ok?: false; error?: string }

type PurchaseMode = 'PLAN' | 'ADDON'

type LastInvoice = {
  id: string
  provider: string
  status: string
  planTier: PlanTier
  billingCycle: BillingCycle
  currency: string
  amountCOP: number
  discountPct: number
  externalReference: string
  checkoutUrl: string | null
  transactionId: string | null
  paymentMethod: string | null
  quotedModules: ModuleKey[]
  expiresAt: string | null
  paidAt: string | null
  createdAt: string
}

type SavedPaymentMethod = {
  id: string
  brand: string
  last4: string
  expMonth: number
  expYear: number
  holderName: string
  isDefault: boolean
  createdAt: string
}

type UserPlanTab = 'planes' | 'historial'

export default function PlanPage() {
  const searchParams = useSearchParams()
  const blockedModule = searchParams?.get('blockedModule') ?? null
  const purchaseMode = searchParams?.get('purchaseMode') === 'ADDON' ? 'ADDON' : 'PLAN'
  const requestedTier = searchParams?.get('plan') ?? null

  const [isSuperAdmin, setIsSuperAdmin] = useState(false)

  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [current, setCurrent] = useState<PlanCatalogInfo | null>(null)
  const [all, setAll] = useState<PlanCatalogInfo[]>([])
  const [empresa, setEmpresa] = useState<{
    planTier: PlanTier
    billingCycle: BillingCycle
    planValidUntil: string | null
  } | null>(null)
  const [invoices, setInvoices] = useState<LastInvoice[]>([])
  const [modulePriceMap, setModulePriceMap] = useState<Partial<Record<ModuleKey, number>>>({})
  const [commercialPriceMap, setCommercialPriceMap] = useState<Record<string, number>>({})
  const [cycle, setCycle] = useState<BillingCycle>("MONTHLY")
  const [isPaying, setIsPaying] = useState(false)
  const [selectedModules, setSelectedModules] = useState<(typeof PLAN_MODULE_CATALOG)[number]["module"][]>([])
  const [activeTab, setActiveTab] = useState<PlanSectionTab>('planes')
  const [storageUsage, setStorageUsage] = useState<{
    totalBytes: number
    usedBytes: number
    freeBytes: number
    filesCount: number
    foldersCount: number
    lastUploadedAt: string | null
    breakdown: {
      crm: number
      uploads: number
      scans: number
      backups: number
      s3: number
    } | null
  } | null>(null)
  const [planUsage, setPlanUsage] = useState<{
    planTier: PlanTier
    meters: Array<{ key: string; label: string; current: number; max: number | null; unit: string; monthly: boolean }>
  } | null>(null)
  const [userTab, setUserTab] = useState<UserPlanTab>('planes')
  const [paymentMethods, setPaymentMethods] = useState<SavedPaymentMethod[]>([])
  const [savingMethod, setSavingMethod] = useState(false)
  const [cardHolder, setCardHolder] = useState('')
  const [cardNumber, setCardNumber] = useState('')
  const [expMonth, setExpMonth] = useState('')
  const [expYear, setExpYear] = useState('')
  const [makeDefault, setMakeDefault] = useState(false)
  const { toast } = useToast()

  function formatBytes(value: number) {
    if (!Number.isFinite(value) || value <= 0) return '0 B'
    const units = ['B', 'KB', 'MB', 'GB', 'TB']
    const exponent = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1)
    const size = value / 1024 ** exponent
    return `${size >= 100 || exponent === 0 ? Math.round(size) : size.toFixed(1)} ${units[exponent]}`
  }

  function formatDateTime(value: string | null | undefined) {
    if (!value) return 'Sin cargas aún'
    try {
      return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
    } catch {
      return value
    }
  }

  function getStorageLevel(percentage: number) {
    if (percentage >= 95) return 'critical'
    if (percentage >= 80) return 'warning'
    return 'normal'
  }

  useEffect(() => {
    let cancelled = false

    async function load() {
      setIsLoading(true)
      setError(null)
      try {
        const res = await fetch("/api/plan")
        const json = (await res.json().catch(() => ({}))) as PlanApiResponse

        if (!res.ok) {
          setError(("error" in json && json.error) || "No se pudo cargar el plan")
          return
        }

        if (!cancelled && "ok" in json && json.ok) {
          setCurrent(json.current)
          setEmpresa(json.empresa)
          setCycle(json.empresa?.billingCycle ?? "MONTHLY")
          setAll(json.all)
          setInvoices(json.invoices)
          setStorageUsage(json.storageUsage)
          setPlanUsage(json.planUsage)
          setModulePriceMap(Object.fromEntries(json.modulePrices.map((row) => [row.module, row.priceCOP])) as Partial<Record<ModuleKey, number>>)
          setCommercialPriceMap(Object.fromEntries(json.commercialPrices.map((row) => [row.code, row.priceCOP])))
          return
        }

        if (!cancelled) {
          setError("Respuesta inválida del servidor")
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Error inesperado")
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()

    // Si vienes del callback de Bold (?ref=...), refresca unos segundos para capturar el webhook.
    let interval: number | null = null
    let timeout: number | null = null
    try {
      const ref = new URLSearchParams(window.location.search).get("ref")
      if (ref) {
        interval = window.setInterval(() => {
          void load()
        }, 3000)
        timeout = window.setTimeout(() => {
          if (interval) window.clearInterval(interval)
        }, 30000)
      }
    } catch {
      // ignore
    }

    return () => {
      cancelled = true
      if (interval) window.clearInterval(interval)
      if (timeout) window.clearTimeout(timeout)
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadMe() {
      try {
        const res = await fetch('/api/me', { cache: 'no-store' })
        const json = (await res.json().catch(() => null)) as
          | { success?: boolean; data?: { isPlanOwner?: boolean; canManageBilling?: boolean } | null }
          | null

        if (!cancelled && res.ok && json?.success) {
          setIsSuperAdmin(Boolean(json.data?.canManageBilling && !json.data?.isPlanOwner))
        }
      } catch {
        // ignore
      }
    }

    void loadMe()
    return () => {
      cancelled = true
    }
  }, [])

  const sortedPlans = useMemo(() => {
    const order: PlanTier[] = ["CRM", "BASIC", "MEDIO", "INTERMEDIO", "FULL"]
    return [...all].sort((a, b) => (a.displayOrder ?? order.indexOf(a.tier)) - (b.displayOrder ?? order.indexOf(b.tier)))
  }, [all])

  const comparisonPlans = useMemo(() => sortedPlans.filter((plan) => plan.tier in PLAN_DETAILS), [sortedPlans])

  const basePlanPriceMap = useMemo(() => {
    return Object.fromEntries(sortedPlans.map((plan) => [plan.tier, plan.precioMensualCOP])) as Partial<Record<PlanTier, number>>
  }, [sortedPlans])

  const pricedCatalog = useMemo(() => buildPlanModuleCatalog(modulePriceMap), [modulePriceMap])
  const commercialPricing = useMemo(() => buildCommercialPricingSnapshot(commercialPriceMap), [commercialPriceMap])
  const commercialSegmentMatrix = useMemo(() => buildCommercialSegmentMatrix(commercialPricing), [commercialPricing])

  const modulesByCategory = useMemo(() => {
    return pricedCatalog.reduce<Record<string, typeof pricedCatalog>>((acc, item) => {
      const bucket = acc[item.category] ?? []
      bucket.push(item)
      acc[item.category] = bucket
      return acc
    }, {})
  }, [pricedCatalog])

  const recommendedTier = useMemo(() => getMinimumPlanTierForModules(selectedModules), [selectedModules])

  const recommendedPlan = useMemo(() => {
    return sortedPlans.find((plan) => plan.tier === recommendedTier) ?? null
  }, [recommendedTier, sortedPlans])

  const modularQuote = useMemo(() => getModularPlanQuote({ selectedModules, cycle, modulePriceMap, basePlanPriceMap }), [selectedModules, cycle, modulePriceMap, basePlanPriceMap])
  const recommendedPrice = modularQuote.totalCOP
  const addonMonthlyTotal = useMemo(() => {
    return selectedModules.reduce((sum, moduleKey) => {
      const item = pricedCatalog.find((module) => module.module === moduleKey)
      return sum + (item?.activationPriceMonthlyCOP ?? 0)
    }, 0)
  }, [pricedCatalog, selectedModules])
  const addonTotal = useMemo(() => {
    if (cycle === 'MONTHLY') return addonMonthlyTotal
    return Math.round(addonMonthlyTotal * 12 * 0.9)
  }, [addonMonthlyTotal, cycle])

  const includedModulesForRecommendedTier = useMemo(() => {
    return new Set(getDefaultEnabledModulesForPlan(recommendedTier))
  }, [recommendedTier])

  function getCatalogPrice(plan: PlanCatalogInfo | null, billingCycle: BillingCycle) {
    if (!plan) return 0
    if (billingCycle === 'MONTHLY') return plan.precioMensualCOP
    return Math.round(plan.precioMensualCOP * 12 * 0.9)
  }

  const currentRecommendedDifference = useMemo(() => {
    if (!current || current.tier === recommendedTier) return null

    const currentPrice = getCatalogPrice(current, cycle)
    return recommendedPrice - currentPrice
  }, [current, recommendedPrice, recommendedTier, cycle])

  const comparisonFeatures = useMemo<ComparisonFeature[]>(() => {
    const storageAvailability = Object.fromEntries(
      comparisonPlans.map((plan) => [plan.tier, typeof plan.storageLimitGb === 'number' ? `${plan.storageLimitGb} GB` : 'N/D'])
    ) as Record<PlanTier, boolean | string>

    return [
      ...PLAN_COMPARISON,
      { label: 'Espacio CRM / archivos', availability: storageAvailability },
    ]
  }, [comparisonPlans])

  const activeCatalogPlans = useMemo(() => sortedPlans.filter((plan) => plan.active !== false), [sortedPlans])
  const userVisiblePlans = useMemo(() => {
    const orderMap = new Map(USER_PLAN_ORDER.map((tier, index) => [tier, index]))
    return activeCatalogPlans
      .filter((plan) => USER_PLAN_ORDER.includes(plan.tier))
      .sort((a, b) => (orderMap.get(a.tier) ?? 99) - (orderMap.get(b.tier) ?? 99))
  }, [activeCatalogPlans])

  const planStorageSummary = useMemo(() => {
    return activeCatalogPlans.map((plan) => ({
      tier: plan.tier,
      nombre: plan.nombre,
      storageLabel: typeof plan.storageLimitGb === 'number' ? `${plan.storageLimitGb} GB` : 'Pendiente',
    }))
  }, [activeCatalogPlans])

  const storageUsagePct = useMemo(() => {
    if (!storageUsage?.totalBytes || storageUsage.totalBytes <= 0) return 0
    return Math.min(100, Math.round((storageUsage.usedBytes / storageUsage.totalBytes) * 100))
  }, [storageUsage])

  const storageLevel = useMemo(() => getStorageLevel(storageUsagePct), [storageUsagePct])
  const storageAccentClass = storageLevel === 'critical'
    ? 'bg-rose-600'
    : storageLevel === 'warning'
      ? 'bg-amber-500'
      : 'bg-emerald-600'
  const storagePanelClass = storageLevel === 'critical'
    ? 'border-rose-200 bg-rose-50/70'
    : storageLevel === 'warning'
      ? 'border-amber-200 bg-amber-50/70'
      : 'border-emerald-200 bg-emerald-50/70'
  const storageAlertCopy = storageLevel === 'critical'
    ? 'Estás muy cerca del límite del plan. Conviene liberar archivos o subir de capacidad.'
    : storageLevel === 'warning'
      ? 'El consumo ya supera el 80%. Conviene vigilar nuevas cargas.'
      : 'El consumo está en rango saludable.'

  const hrPlanPricing = useMemo(
    () => getHrPlanPricingSummaryFromCatalog(commercialPricing.hrParent, commercialPricing.hrSubmodules, cycle),
    [commercialPricing, cycle],
  )
  const systemSuitePricing = useMemo(
    () => getSystemSuitePricingSummaryFromCatalog(commercialPricing.systemSuiteGlobal, commercialPricing.systemSuiteParents, cycle),
    [commercialPricing, cycle],
  )
  const publicBenchmarkBands = useMemo(() => getPublicBenchmarkBandsCOP(), [])
  const publicBenchmarkScenarios = useMemo(() => getPublicBenchmarkScenariosCOP([10, 20]), [])

  useEffect(() => {
    if (!current || selectedModules.length > 0) return

    if (purchaseMode === 'ADDON' && blockedModule && pricedCatalog.some((item) => item.module === blockedModule)) {
      setSelectedModules([blockedModule as (typeof PLAN_MODULE_CATALOG)[number]["module"]])
      return
    }

    const initialModules = pricedCatalog
      .map((item) => item.module)
      .filter((moduleKey) => getDefaultEnabledModulesForPlan(current.tier).includes(moduleKey))

    if (blockedModule && pricedCatalog.some((item) => item.module === blockedModule)) {
      setSelectedModules(Array.from(new Set([...initialModules, blockedModule as (typeof PLAN_MODULE_CATALOG)[number]["module"]])))
      return
    }

    setSelectedModules(initialModules)
  }, [blockedModule, current, pricedCatalog, purchaseMode, selectedModules.length])

  function renderAvailability(value: boolean | string) {
    if (typeof value === 'string') return <span className="font-medium text-slate-800">{value}</span>
    return value ? <span className="font-semibold text-emerald-600">✓</span> : <span className="font-semibold text-rose-600">✕</span>
  }

  function toggleModule(moduleKey: (typeof PLAN_MODULE_CATALOG)[number]["module"]) {
    setSelectedModules((prev) => {
      if (prev.includes(moduleKey)) return prev.filter((item) => item !== moduleKey)
      return [...prev, moduleKey]
    })
  }

  async function startPayment(tier: PlanTier, modules: (typeof PLAN_MODULE_CATALOG)[number]["module"][] = [], mode: PurchaseMode = 'PLAN') {
    setIsPaying(true)
    setError(null)
    try {
      const res = await fetch("/api/billing/bold/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier, cycle, selectedModules: modules, purchaseMode: mode }),
      })

      const json = (await res.json().catch(() => ({}))) as CreateBoldLinkResponse
      if (!res.ok || !("ok" in json) || !json.ok) {
        setError(("error" in json && json.error) || "No se pudo iniciar el pago")
        return
      }

      if (!json.url) {
        setError("Respuesta inválida del servidor (sin url)")
        return
      }

      window.location.href = json.url
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error inesperado")
    } finally {
      setIsPaying(false)
    }
  }

  function invoiceStatusLabel(status: string) {
    const map: Record<string, string> = {
      PENDING: 'Pendiente',
      PAID: 'Aprobado',
      REJECTED: 'Rechazado',
      VOID: 'Anulado',
      EXPIRED: 'Expirado',
    }
    return map[status] ?? status
  }

  function invoiceStatusClass(status: string) {
    if (status === 'PAID') return 'bg-emerald-50 text-emerald-700 border-emerald-200'
    if (status === 'PENDING') return 'bg-amber-50 text-amber-700 border-amber-200'
    if (status === 'REJECTED') return 'bg-rose-50 text-rose-700 border-rose-200'
    if (status === 'VOID') return 'bg-slate-100 text-slate-600 border-slate-200'
    return 'bg-slate-50 text-slate-600 border-slate-200'
  }

  function detectCardBrand(number: string): string {
    const digits = number.replace(/\D/g, '')
    if (/^4/.test(digits)) return 'VISA'
    if (/^(5[1-5]|2[2-7])/.test(digits)) return 'MASTERCARD'
    if (/^3[47]/.test(digits)) return 'AMEX'
    return 'OTRA'
  }

  async function loadPaymentMethods() {
    try {
      const res = await fetch('/api/billing/payment-methods', { cache: 'no-store' })
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; data?: SavedPaymentMethod[] }
      if (res.ok && json.ok) setPaymentMethods(json.data ?? [])
    } catch {
      // ignore
    }
  }

  async function savePaymentMethod() {
    const digits = cardNumber.replace(/\D/g, '')
    const holder = cardHolder.trim()
    const month = Number(expMonth)
    const year = Number(expYear)

    if (digits.length < 4) {
      toast({ title: 'Número de tarjeta inválido', description: 'Ingresa al menos los últimos 4 dígitos de la tarjeta.', variant: 'destructive' })
      return
    }
    if (!holder || !month || !year) {
      toast({ title: 'Faltan datos', description: 'Completa titular, mes y año de vencimiento.', variant: 'destructive' })
      return
    }

    setSavingMethod(true)
    try {
      const brand = detectCardBrand(digits)
      const last4 = digits.slice(-4)
      const res = await fetch('/api/billing/payment-methods', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brand, last4, expMonth: month, expYear: year, holderName: holder, isDefault: makeDefault }),
      })
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string }
      if (!res.ok || !json.ok) {
        toast({ title: 'No se pudo guardar', description: json.error ?? 'Revisa los datos e inténtalo de nuevo.', variant: 'destructive' })
        return
      }
      toast({ title: 'Método de pago guardado', description: `${brand} •••• ${last4}` })
      setCardHolder('')
      setCardNumber('')
      setExpMonth('')
      setExpYear('')
      setMakeDefault(false)
      await loadPaymentMethods()
    } catch {
      toast({ title: 'No se pudo guardar', description: 'Error inesperado. Inténtalo de nuevo.', variant: 'destructive' })
    } finally {
      setSavingMethod(false)
    }
  }

  async function removePaymentMethod(id: string) {
    try {
      const res = await fetch(`/api/billing/payment-methods/${encodeURIComponent(id)}`, { method: 'DELETE' })
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean }
      if (!res.ok || !json.ok) {
        toast({ title: 'No se pudo eliminar', variant: 'destructive' })
        return
      }
      toast({ title: 'Método de pago eliminado' })
      await loadPaymentMethods()
    } catch {
      toast({ title: 'No se pudo eliminar', variant: 'destructive' })
    }
  }

  function downloadReceipt(invoiceId: string) {
    const anchor = document.createElement('a')
    anchor.href = `/api/billing/invoices/${encodeURIComponent(invoiceId)}/receipt`
    anchor.style.display = 'none'
    document.body.appendChild(anchor)
    anchor.click()
    document.body.removeChild(anchor)
  }

  function handleUserTabChange(value: string) {
    const next: UserPlanTab = value === 'historial' ? 'historial' : 'planes'
    setUserTab(next)
    if (next === 'historial') void loadPaymentMethods()
  }

  return (
    <div className="space-y-4 p-3 sm:p-4 lg:p-6">
      <ErpPageHero
        breadcrumbs={[{ label: 'Inicio', href: '/dashboard' }, { label: 'Administración' }, { label: 'Plan' }]}
        title="Plan"
        description={isSuperAdmin ? 'Vista extendida del catálogo y estrategia comercial.' : 'Elige el plan que mejor se ajuste a tu operación.'}
        actions={isSuperAdmin ? (
          <Button asChild variant="outline">
            <Link href="/dashboard/configuracion/super-admin/modulos-por-plan">Administrar catálogo</Link>
          </Button>
        ) : undefined}
      />

      {!isSuperAdmin && blockedModule ? (
        <Card>
          <CardHeader>
            <CardTitle>No incluido en tu plan</CardTitle>
            <CardDescription>
              El módulo <span className="font-medium">{blockedModule}</span> no está habilitado en tu plan actual.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="text-sm text-gray-700">
              {purchaseMode === 'ADDON'
                ? 'Estás cotizando este módulo como adicional independiente. Si prefieres que quede cubierto por un plan superior, cambia al modo upgrade.'
                : 'Selecciona un plan superior para activarlo o cómpralo como adicional independiente sin cambiar de plan.'}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const base = `/dashboard/configuracion/plan?blockedModule=${encodeURIComponent(blockedModule)}`
                window.location.href = purchaseMode === 'ADDON' ? base : `${base}&purchaseMode=ADDON`
              }}
            >
              {purchaseMode === 'ADDON' ? 'Ver planes superiores' : 'Comprar como adicional independiente'}
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {!isSuperAdmin ? (
        <Tabs value={userTab} onValueChange={handleUserTabChange} className="space-y-4">
          <TabsList className="h-auto w-full flex-wrap justify-start rounded-2xl bg-slate-100 p-1">
            <TabsTrigger value="planes" className="rounded-xl">Planes</TabsTrigger>
            <TabsTrigger value="historial" className="rounded-xl">Historial de pagos</TabsTrigger>
          </TabsList>

          <TabsContent value="planes" className="space-y-4">
            <section className="overflow-hidden rounded-[32px] border border-slate-200 bg-[radial-gradient(circle_at_top,_rgba(59,130,246,0.12),_transparent_32%),linear-gradient(180deg,#ffffff_0%,#f8fbff_100%)] px-5 py-8 shadow-[0_24px_80px_-48px_rgba(15,23,42,0.45)] md:px-8 md:py-10">
              <div className="mx-auto max-w-4xl text-center">
                <h2 className="text-3xl font-semibold tracking-tight text-slate-950 md:text-5xl">Una sola tarifa. Una sola plataforma. Todo tu negocio en un solo lugar.</h2>
                <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-600 md:text-base">Compara los planes disponibles, elige el ciclo de facturación y compra el plan que mejor soporte la etapa actual de tu empresa.</p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs font-medium text-slate-600">
                  <span className="rounded-full border border-slate-200 bg-white/90 px-3 py-1.5">Plan actual: {current?.nombre ?? current?.tier ?? 'Sin plan'}</span>
                  {cycle === 'YEARLY' ? <span className="rounded-full bg-amber-100 px-3 py-1.5 text-amber-900">Ahorro anual del 10%</span> : null}
                </div>
                <div className="mt-7 flex justify-center">
                  <div className="inline-flex rounded-[20px] border border-slate-200 bg-white p-1 shadow-sm">
                    <button
                      type="button"
                      onClick={() => setCycle('MONTHLY')}
                      disabled={isPaying}
                      className={cn('rounded-2xl px-5 py-2.5 text-sm font-semibold transition', cycle === 'MONTHLY' ? 'bg-slate-950 text-white shadow-sm' : 'text-slate-600 hover:text-slate-950')}
                    >
                      Al mes
                    </button>
                    <button
                      type="button"
                      onClick={() => setCycle('YEARLY')}
                      disabled={isPaying}
                      className={cn('rounded-2xl px-5 py-2.5 text-sm font-semibold transition', cycle === 'YEARLY' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-950')}
                    >
                      Al año
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {error ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}
            {isLoading ? <div className="rounded-2xl border border-slate-200 bg-white px-4 py-6 text-sm text-slate-600">Cargando planes...</div> : null}

            {!isLoading ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
              {userVisiblePlans.map((p) => {
                const isCurrent = current?.tier === p.tier
                const isRequested = requestedTier === p.tier && !isCurrent
                const displayPrice = getCatalogPrice(p, cycle)
                const disablePay = isPaying || (isCurrent && empresa?.billingCycle === cycle && !!empresa?.planValidUntil)
                const details = {
                  ...PLAN_DETAILS[p.tier],
                  tagline: p.tagline ?? PLAN_DETAILS[p.tier].tagline,
                  forWho: p.forWho ?? PLAN_DETAILS[p.tier].forWho,
                  incluye: p.incluye ?? PLAN_DETAILS[p.tier].incluye,
                  alcance: p.alcance ?? PLAN_DETAILS[p.tier].alcance,
                }

                return (
                  <Card
                    key={p.tier}
                    className={cn(
                      'relative overflow-hidden rounded-[28px] border shadow-[0_22px_70px_-46px_rgba(15,23,42,0.42)]',
                      isCurrent ? 'border-sky-300 bg-[linear-gradient(180deg,#eff6ff_0%,#ffffff_38%,#f8fafc_100%)]' : isRequested ? 'border-lime-400 ring-2 ring-lime-300 bg-[linear-gradient(180deg,#f7fee7_0%,#ffffff_40%,#f8fafc_100%)]' : 'border-slate-200 bg-[linear-gradient(180deg,#ffffff_0%,#f8fafc_100%)]'
                    )}
                  >
                    <CardHeader className="space-y-4 pb-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <CardTitle className="text-[30px] leading-none text-slate-950">{p.nombre}</CardTitle>
                          <CardDescription className="mt-2 text-sm leading-6 text-slate-600">{USER_PLAN_PROGRESSIVE_COPY[p.tier] ?? p.descripcion}</CardDescription>
                        </div>
                        {isCurrent ? <span className="rounded-full bg-sky-600 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-white">Actual</span> : isRequested ? <span className="rounded-full bg-lime-500 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-950">Seleccionado</span> : null}
                      </div>

                      <div>
                        <div className="text-4xl font-black tracking-tight text-slate-950">{formatCOP(displayPrice)}</div>
                        <div className="mt-1 text-sm text-slate-500">{cycle === 'YEARLY' ? 'COP / año' : 'COP / mes'}</div>
                      </div>

                      {typeof p.storageLimitGb === 'number' ? (
                        <div className="rounded-2xl bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700">Espacio incluido: {p.storageLimitGb} GB</div>
                      ) : null}

                      <Button
                        className={cn('h-11 w-full rounded-2xl text-sm font-semibold', isCurrent ? 'bg-slate-200 text-slate-700 hover:bg-slate-200' : 'bg-lime-400 text-slate-950 hover:bg-lime-300')}
                        disabled={disablePay}
                        onClick={() => startPayment(p.tier)}
                      >
                        {isPaying ? 'Redirigiendo...' : isCurrent ? 'Plan actual' : 'Comprar plan'}
                      </Button>
                    </CardHeader>

                    <CardContent className="space-y-5 pt-0">
                      <div>
                        <div className="text-sm font-semibold text-slate-950">{cleanPlanGroupTitle(details.tagline)}</div>
                        <p className="mt-2 text-sm leading-6 text-slate-600">{details.forWho}</p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {details.alcance.map((item, index) => (
                          <span key={`${item}-${index}`} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700">{item}</span>
                        ))}
                      </div>

                      <div className="space-y-3">
                        {details.incluye.filter((group) => group.items.length > 0).map((group, groupIndex) => (
                          <details key={`${group.title}-${groupIndex}`} className="rounded-2xl border border-slate-200 bg-white/80 px-4 py-3 open:bg-white">
                            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-slate-900">
                              <span>{cleanPlanGroupTitle(group.title)}</span>
                              <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500">{group.items.length} items</span>
                            </summary>
                            <ul className="mt-3 space-y-2 text-sm text-slate-600">
                              {group.items.map((item, itemIndex) => (
                                <li key={`${item}-${itemIndex}`} className="flex items-start gap-2">
                                  <span className="mt-1 h-1.5 w-1.5 rounded-full bg-sky-500" />
                                  <span>{item}</span>
                                </li>
                              ))}
                            </ul>
                          </details>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          ) : null}

            <RetentionPolicyCard />
          </TabsContent>

          <TabsContent value="historial" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Historial de pagos</CardTitle>
                <CardDescription>Consulta cuándo pagaste, el monto, el estado de la transacción y descarga el recibo.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {!invoices.length ? (
                  <div className="text-sm text-gray-600">Aún no hay pagos registrados.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-[760px] w-full text-sm">
                      <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                        <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-[0.14em] text-slate-500">
                          <th className="sticky left-0 z-10 border-r border-border bg-slate-50 px-3 py-2.5 font-semibold">Fecha</th>
                          <th className="px-3 py-2.5 font-semibold">Monto</th>
                          <th className="px-3 py-2.5 font-semibold">Estado</th>
                          <th className="px-3 py-2.5 font-semibold">ID de transacción</th>
                          <th className="px-3 py-2.5 font-semibold">Método de pago</th>
                          <th className="sticky right-0 z-10 border-l border-border bg-slate-50 px-3 py-2.5 font-semibold">Recibo</th>
                        </tr>
                      </thead>
                      <tbody>
                        {invoices.map((invoice) => (
                          <tr key={invoice.id} className="border-b border-slate-100 last:border-b-0">
                            <td className="sticky left-0 z-10 border-r border-border bg-white px-3 py-2.5 text-slate-700">{new Date(invoice.paidAt ?? invoice.createdAt).toLocaleString('es-CO')}</td>
                            <td className="px-3 py-2.5 font-semibold text-slate-900">{formatCOP(invoice.amountCOP)}</td>
                            <td className="px-3 py-2.5">
                              <span className={cn('inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold', invoiceStatusClass(invoice.status))}>
                                {invoiceStatusLabel(invoice.status)}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 font-mono text-xs text-slate-600">{invoice.transactionId ?? invoice.externalReference}</td>
                            <td className="px-3 py-2.5 text-slate-700">{invoice.paymentMethod ?? '—'}</td>
                            <td className="sticky right-0 z-10 border-l border-border bg-white px-3 py-2.5">
                              {invoice.status === 'PAID' ? (
                                <Button variant="outline" size="sm" onClick={() => downloadReceipt(invoice.id)}>
                                  <Download className="mr-2 h-4 w-4" />
                                  Descargar
                                </Button>
                              ) : (
                                <span className="text-xs text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-slate-700" />
                  Método de pago guardado
                </CardTitle>
                <CardDescription>
                  Guarda de forma opcional y segura los datos de tu método de pago. Solo almacenamos la marca, los últimos 4 dígitos y la vigencia; los datos completos los procesa Bold (PCI-DSS).
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {paymentMethods.length ? (
                  <div className="space-y-2">
                    {paymentMethods.map((method) => (
                      <div key={method.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 px-4 py-3">
                        <div>
                          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                            <span>{method.brand}</span>
                            <span className="font-mono text-slate-600">•••• {method.last4}</span>
                            {method.isDefault ? <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-semibold text-sky-700">Predeterminado</span> : null}
                          </div>
                          <div className="mt-1 text-xs text-slate-500">
                            {method.holderName} · vence {String(method.expMonth).padStart(2, '0')}/{String(method.expYear).slice(-2)}
                          </div>
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => removePaymentMethod(method.id)}>
                          <Trash2 className="h-4 w-4 text-rose-600" />
                          <span className="sr-only">Eliminar</span>
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-sm text-slate-600">No tienes métodos de pago guardados.</div>
                )}

                <div className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 md:grid-cols-2">
                  <div className="grid gap-2">
                    <Label>Nombre del titular</Label>
                    <Input value={cardHolder} onChange={(e) => setCardHolder(e.target.value)} placeholder="Como aparece en la tarjeta" />
                  </div>
                  <div className="grid gap-2">
                    <Label>Número de tarjeta</Label>
                    <Input value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} inputMode="numeric" placeholder="•••• •••• •••• ••••" />
                  </div>
                  <div className="grid gap-2">
                    <Label>Mes de vencimiento</Label>
                    <Select value={expMonth} onValueChange={setExpMonth}>
                      <SelectTrigger><SelectValue placeholder="Mes" /></SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                          <SelectItem key={m} value={String(m)}>{String(m).padStart(2, '0')}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label>Año de vencimiento</Label>
                    <Select value={expYear} onValueChange={setExpYear}>
                      <SelectTrigger><SelectValue placeholder="Año" /></SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 16 }, (_, i) => new Date().getFullYear() + i).map((y) => (
                          <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={makeDefault} onChange={(e) => setMakeDefault(e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
                  Usar como método predeterminado
                </label>

                <Button onClick={savePaymentMethod} disabled={savingMethod}>
                  {savingMethod ? 'Guardando…' : 'Guardar método de pago'}
                </Button>

                <div className="border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <Link href="/politica-de-privacidad" className="font-medium text-sky-700 underline underline-offset-2 hover:text-sky-900">
                    Ver políticas de seguridad y privacidad
                  </Link>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      ) : null}

      {isSuperAdmin ? <Card className="border-slate-200 bg-[linear-gradient(180deg,#ffffff_0%,#f8fafc_100%)]">
        <CardHeader className="space-y-4">
          <div>
            <CardTitle>Catálogo y edición de planes</CardTitle>
            <CardDescription>Los tabs extendidos se dejan solo para superadmin.</CardDescription>
          </div>
          <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as PlanSectionTab)}>
            <TabsList className="h-auto flex-wrap justify-start rounded-2xl bg-slate-100 p-1">
              <TabsTrigger value="planes" className="rounded-xl">Planes base</TabsTrigger>
              <TabsTrigger value="suite" className="rounded-xl">Suite del sistema</TabsTrigger>
              <TabsTrigger value="modulos" className="rounded-xl">Arma tu plan por módulos</TabsTrigger>
              <TabsTrigger value="rrhh" className="rounded-xl">Recursos Humanos</TabsTrigger>
              <TabsTrigger value="almacenamiento" className="rounded-xl">Almacenamiento</TabsTrigger>
              <TabsTrigger value="consumo" className="rounded-xl">Consumo y límites</TabsTrigger>
              <TabsTrigger value="historial" className="rounded-xl">Historial de planes</TabsTrigger>
              <TabsTrigger value="comparacion" className="rounded-xl">Diferencias entre planes</TabsTrigger>
            </TabsList>

            <TabsContent value="planes" className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Planes base disponibles</h2>
                <p className="text-sm text-slate-600">Cada tarjeta toma nombre, copy, precio y almacenamiento desde la configuración persistida del plan.</p>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                {activeCatalogPlans.map((p) => {
                  const isCurrent = current?.tier === p.tier
                  const displayPrice = getCatalogPrice(p, cycle)
                  const disablePay = isPaying || isLoading || (isCurrent && empresa?.billingCycle === cycle && !!empresa?.planValidUntil)
                  const details = {
                    ...PLAN_DETAILS[p.tier],
                    tagline: p.tagline ?? PLAN_DETAILS[p.tier].tagline,
                    forWho: p.forWho ?? PLAN_DETAILS[p.tier].forWho,
                    incluye: p.incluye ?? PLAN_DETAILS[p.tier].incluye,
                    alcance: p.alcance ?? PLAN_DETAILS[p.tier].alcance,
                  }

                  return (
                    <Card
                      key={p.tier}
                      className={cn(
                        "border",
                        isCurrent ? "border-blue-500 ring-1 ring-blue-200" : "border-gray-200"
                      )}
                    >
                      <CardHeader>
                        <CardTitle className="flex items-center justify-between">
                          <span>{p.nombre}</span>
                          {isCurrent ? (
                            <span className="text-xs font-semibold text-blue-700 bg-blue-50 px-2 py-1 rounded">
                              Actual
                            </span>
                          ) : null}
                        </CardTitle>
                        <CardDescription>{p.descripcion}</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold text-gray-900">{formatCOP(displayPrice)}</div>
                        <div className="text-sm text-gray-600">{cycle === "YEARLY" ? "COP / año" : "COP / mes"}</div>
                        {typeof p.storageLimitGb === 'number' ? (
                          <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700">Espacio incluido: {p.storageLimitGb} GB</div>
                        ) : null}

                        <div className="mt-4 space-y-2">
                          <div className="text-sm font-medium text-gray-900">{details.tagline}</div>
                          <div className="text-sm text-gray-700">{details.forWho}</div>
                        </div>

                        <div className="mt-4 space-y-3">
                          <div className="text-sm font-semibold text-gray-900">Incluye</div>
                          <div className="space-y-2">
                            {details.incluye.map((group, groupIndex) => (
                              <div key={`${group.title}-${groupIndex}`} className="space-y-1">
                                <div className="text-sm font-medium text-gray-900">{group.title}</div>
                                {group.items.length ? (
                                  <ul className="list-disc pl-5 text-sm text-gray-700">
                                    {group.items.map((it, itemIndex) => (
                                      <li key={`${it}-${itemIndex}`}>{it}</li>
                                    ))}
                                  </ul>
                                ) : null}
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="mt-4 space-y-2">
                          <div className="text-sm font-semibold text-gray-900">Alcance</div>
                          <ul className="list-disc pl-5 text-sm text-gray-700">
                            {details.alcance.map((it, index) => (
                              <li key={`${it}-${index}`}>{it}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="mt-4">
                          <Button
                            className="w-full"
                            disabled={disablePay}
                            variant={isCurrent ? "secondary" : "default"}
                            onClick={() => startPayment(p.tier)}
                          >
                            {isPaying ? "Redirigiendo…" : isCurrent ? "Plan actual" : "Cambiar a este plan"}
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            </TabsContent>

            <TabsContent value="suite" className="space-y-4">
              <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
                <Card className="border-slate-200 bg-[linear-gradient(135deg,#0f172a_0%,#111827_52%,#1e293b_100%)] text-white">
                  <CardHeader>
                    <CardTitle>{commercialPricing.systemSuiteGlobal.title}</CardTitle>
                    <CardDescription className="text-slate-300">{commercialPricing.systemSuiteGlobal.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="rounded-2xl bg-white/10 p-4">
                      <div className="text-xs uppercase tracking-[0.18em] text-slate-300">Costo global sugerido</div>
                      <div className="mt-2 text-4xl font-black">{formatCOP(cycle === 'YEARLY' ? systemSuitePricing.suiteTotalCOP : commercialPricing.systemSuiteGlobal.monthlyPriceCOP)}</div>
                      <div className="text-sm text-slate-300">{cycle === 'YEARLY' ? 'COP / año' : 'COP / mes'}</div>
                    </div>

                    <div className="grid gap-3 md:grid-cols-3">
                      <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                        <div className="text-xs uppercase tracking-[0.16em] text-slate-400">Módulos padre</div>
                        <div className="mt-2 text-2xl font-semibold">{commercialPricing.systemSuiteParents.length}</div>
                      </div>
                      <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                        <div className="text-xs uppercase tracking-[0.16em] text-slate-400">Compra por padres</div>
                        <div className="mt-2 text-2xl font-semibold">{formatCOP(cycle === 'YEARLY' ? systemSuitePricing.parentsSubtotalCOP : systemSuitePricing.parentsSubtotalMonthlyCOP)}</div>
                      </div>
                      <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/10 p-4">
                        <div className="text-xs uppercase tracking-[0.16em] text-emerald-200">Ahorro suite</div>
                        <div className="mt-2 text-2xl font-semibold text-emerald-100">{formatCOP(cycle === 'YEARLY' ? systemSuitePricing.savingsCOP : systemSuitePricing.monthlySavingsCOP)}</div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-white/10 p-4 text-sm text-slate-300">
                      La lógica comercial recomendada queda en tres niveles: submódulo puntual, módulo padre empaquetado y suite global completa.
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-slate-200">
                  <CardHeader>
                    <CardTitle>Cómo vender la suite</CardTitle>
                    <CardDescription>Marco comercial sugerido para preventa, pricing y cierre.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm text-slate-700">
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <div className="font-semibold text-slate-950">Submódulo</div>
                      <p className="mt-1">Entrada por dolor puntual: agenda CRM, inventario, nómina, ATS, desempeño, reportes, etc.</p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <div className="font-semibold text-slate-950">Módulo padre</div>
                      <p className="mt-1">Venta por frente de negocio completo: CRM, Ventas, Finanzas, RRHH, Operaciones, IA o Verticales.</p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <div className="font-semibold text-slate-950">Suite global</div>
                      <p className="mt-1">Venta corporativa cuando el cliente quiere un solo contrato para toda la operación y evita fragmentación de licencias.</p>
                    </div>
                    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                      <div className="font-semibold text-amber-950">Segmento objetivo</div>
                      <p className="mt-1 text-amber-900">
                        {TARGET_COMMERCIAL_SEGMENT.market}. Normalmente {TARGET_COMMERCIAL_SEGMENT.employeesRange} y {TARGET_COMMERCIAL_SEGMENT.activeUsersRange}.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card className="border-slate-200">
                <CardHeader>
                  <CardTitle>Comparativo de mercado</CardTitle>
                  <CardDescription>
                    Referencia comercial usada para defender precios frente a Odoo, Buk, Siesa, SAP, Oracle y Salesforce.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-3 lg:grid-cols-3">
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <div className="text-xs uppercase tracking-[0.16em] text-slate-500">Odoo estándar</div>
                      <div className="mt-2 text-2xl font-bold text-slate-950">{formatCOP(publicBenchmarkBands.odooStandardUserMonthlyCOP)}</div>
                      <div className="text-sm text-slate-600">aprox. por usuario / mes</div>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <div className="text-xs uppercase tracking-[0.16em] text-slate-500">Odoo custom</div>
                      <div className="mt-2 text-2xl font-bold text-slate-950">{formatCOP(publicBenchmarkBands.odooCustomUserMonthlyCOP)}</div>
                      <div className="text-sm text-slate-600">aprox. por usuario / mes</div>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <div className="text-xs uppercase tracking-[0.16em] text-slate-500">Salesforce Pro</div>
                      <div className="mt-2 text-2xl font-bold text-slate-950">{formatCOP(publicBenchmarkBands.salesforceProUserMonthlyCOP)}</div>
                      <div className="text-sm text-slate-600">aprox. por usuario / mes</div>
                    </div>
                  </div>

                    <div className="grid gap-3 lg:grid-cols-2">
                      {publicBenchmarkScenarios.map((scenario) => (
                        <div key={scenario.userCount} className="rounded-2xl border border-sky-200 bg-sky-50 p-4">
                          <div className="text-xs uppercase tracking-[0.16em] text-sky-700">Lectura rápida {scenario.userCount} usuarios</div>
                          <div className="mt-3 space-y-1 text-sm text-sky-950">
                            <div>Odoo Custom: {formatCOP(scenario.odooCustomMonthlyCOP)} / mes</div>
                            <div>Salesforce Pro: {formatCOP(scenario.salesforceProMonthlyCOP)} / mes</div>
                            <div>Salesforce Enterprise: {formatCOP(scenario.salesforceEnterpriseMonthlyCOP)} / mes</div>
                            <div className="pt-1 font-semibold">SGDigital Suite Global: {formatCOP(commercialPricing.systemSuiteGlobal.monthlyPriceCOP)} / mes</div>
                          </div>
                        </div>
                      ))}
                    </div>

                  <div className="overflow-hidden rounded-2xl border border-slate-200">
                    <div className="grid grid-cols-[1.1fr_1fr_1.2fr] bg-slate-100 px-4 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-slate-600">
                      <span>Proveedor</span>
                      <span>Modelo</span>
                      <span>Referencia</span>
                    </div>
                    {MARKET_PRICING_BENCHMARKS.map((benchmark) => (
                      <div key={benchmark.vendor} className="grid grid-cols-[1.1fr_1fr_1.2fr] gap-3 border-t border-slate-200 px-4 py-3 text-sm text-slate-700">
                        <div>
                          <div className="font-semibold text-slate-950">{benchmark.vendor}</div>
                          <div className="text-xs text-slate-500">{benchmark.focus}</div>
                        </div>
                        <div>{benchmark.publicPriceLabel}</div>
                        <div>{benchmark.benchmarkNote}</div>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
                    <div className="font-semibold">Posicionamiento SGDigital</div>
                    <p className="mt-1">{SGDIGITAL_PRICING_POSITIONING.summary}</p>
                    <div className="mt-3 grid gap-2 lg:grid-cols-2">
                      {SGDIGITAL_PRICING_POSITIONING.rules.map((rule) => (
                        <div key={rule} className="rounded-xl border border-emerald-200 bg-white/75 px-3 py-2">
                          {rule}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-3 lg:grid-cols-3">
                    {commercialSegmentMatrix.map((segment) => (
                      <div key={segment.segment} className="rounded-2xl border border-slate-200 bg-white p-4">
                        <div className="text-xs uppercase tracking-[0.16em] text-slate-500">{segment.segment}</div>
                        <div className="mt-2 text-lg font-bold text-slate-950">{segment.employeesRange}</div>
                        <div className="text-sm text-slate-600">{segment.activeUsersRange}</div>
                        <div className="mt-3 text-sm font-medium text-slate-900">{segment.recommendedMotion}</div>
                        <div className="mt-3 text-sm text-slate-700">
                          Ticket sugerido: {formatCOP(segment.monthlyFromCOP)}{segment.monthlyToCOP ? ` a ${formatCOP(segment.monthlyToCOP)}` : ''} / mes
                        </div>
                        <p className="mt-3 text-sm text-slate-600">{segment.note}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <div className="grid gap-4 xl:grid-cols-2">
                {commercialPricing.systemSuiteParents.map((parent) => {
                  const submodulesSubtotal = parent.submodules.reduce((sum, item) => sum + item.monthlyPriceCOP, 0)
                  const bundlePrice = cycle === 'YEARLY'
                    ? Math.round(parent.monthlyBundlePriceCOP * 12 * 0.9)
                    : parent.monthlyBundlePriceCOP
                  const submodulesPrice = cycle === 'YEARLY'
                    ? Math.round(submodulesSubtotal * 12 * 0.9)
                    : submodulesSubtotal

                  return (
                    <Card key={parent.code} className="border-slate-200">
                      <CardHeader>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <CardTitle>{parent.title}</CardTitle>
                            <CardDescription>{parent.description}</CardDescription>
                          </div>
                          <div className="rounded-2xl bg-slate-950 px-4 py-3 text-right text-white">
                            <div className="text-[11px] uppercase tracking-[0.16em] text-slate-300">Paquete padre</div>
                            <div className="mt-1 text-2xl font-bold">{formatCOP(bundlePrice)}</div>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">{parent.audience}</div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          {parent.submodules.map((submodule) => (
                            <div key={submodule.code} className="rounded-2xl border border-slate-200 bg-white p-4">
                              <div className="text-sm font-semibold text-slate-950">{submodule.title}</div>
                              <div className="mt-1 text-xs text-slate-500">{submodule.code}</div>
                              <p className="mt-3 text-sm text-slate-600">{submodule.description}</p>
                              <div className="mt-4 text-lg font-bold text-slate-950">{formatCOP(cycle === 'YEARLY' ? Math.round(submodule.monthlyPriceCOP * 12 * 0.9) : submodule.monthlyPriceCOP)}</div>
                            </div>
                          ))}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm">
                          <span className="font-medium text-emerald-900">Suma de submódulos: {formatCOP(submodulesPrice)}</span>
                          <span className="font-semibold text-emerald-900">Ahorro paquete: {formatCOP(Math.max(0, submodulesPrice - bundlePrice))}</span>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            </TabsContent>

            <TabsContent value="modulos" className="space-y-4">
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.6fr_0.9fr]">
                <Card className="border-slate-200 bg-[linear-gradient(135deg,#fff7ed_0%,#ffffff_48%,#eff6ff_100%)]">
                  <CardHeader>
                    <CardTitle>Arma tu plan por módulos</CardTitle>
                    <CardDescription>
                      Selecciona los módulos que realmente vas a usar. El sistema te recomienda el plan mínimo que los cubre y actualiza el valor en tiempo real.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    {Object.entries(modulesByCategory).map(([category, modules]) => (
                      <div key={category} className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-semibold text-slate-900">{category}</div>
                            <div className="text-xs text-slate-600">Activa solo lo que aporta valor a esta etapa de la operación.</div>
                          </div>
                        </div>

                        <div className="grid gap-3 md:grid-cols-2">
                          {modules.map((module) => {
                            const selected = selectedModules.includes(module.module)
                            const startingTier = getMinimumPlanTierForModules([module.module])

                            return (
                              <button
                                key={module.module}
                                type="button"
                                onClick={() => toggleModule(module.module)}
                                className={cn(
                                  "rounded-2xl border p-4 text-left transition",
                                  selected
                                    ? "border-slate-900 bg-slate-900 text-white shadow-lg shadow-slate-300/60"
                                    : "border-white/70 bg-white/80 text-slate-900 shadow-sm hover:border-slate-300 hover:bg-white"
                                )}
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div>
                                    <div className="text-sm font-semibold">{module.nombre}</div>
                                    <div className={cn("mt-1 text-xs", selected ? "text-slate-200" : "text-slate-600")}>{module.descripcion}</div>
                                  </div>
                                  <span
                                    className={cn(
                                      "rounded-full px-2 py-1 text-[11px] font-semibold",
                                      selected ? "bg-white/15 text-white" : "bg-slate-100 text-slate-700"
                                    )}
                                  >
                                    + {formatCOP(module.activationPriceMonthlyCOP)}/mes
                                  </span>
                                </div>
                                <div className={cn("mt-3 text-[11px] font-medium uppercase tracking-[0.16em]", selected ? "text-slate-300" : "text-slate-500")}>
                                  Tier mínimo: {startingTier}
                                </div>
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                <Card className="border-slate-200 bg-slate-950 text-white">
          <CardHeader>
            <CardTitle>{purchaseMode === 'ADDON' ? 'Resumen del adicional' : 'Resumen de cotización'}</CardTitle>
            <CardDescription className="text-slate-300">
              {purchaseMode === 'ADDON'
                ? 'Este modo conserva tu plan actual y solo cobra los módulos adicionales que decidas activar.'
                : 'La plataforma se cobra por plan. La calculadora encuentra el tier mínimo que soporta tu combinación actual.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="rounded-2xl bg-white/10 p-4">
              <div className="text-xs uppercase tracking-[0.2em] text-slate-300">
                {purchaseMode === 'ADDON' ? 'Compra adicional' : 'Plan recomendado'}
              </div>
              <div className="mt-2 text-3xl font-bold">
                {purchaseMode === 'ADDON' ? `Mantener ${current?.nombre ?? current?.tier ?? 'tu plan actual'}` : recommendedPlan?.nombre ?? recommendedTier}
              </div>
              <div className="mt-1 text-sm text-slate-300">
                {purchaseMode === 'ADDON'
                  ? 'El módulo se activa aparte y se habilita para tu empresa al confirmarse el pago.'
                  : recommendedPlan?.descripcion ?? 'Configuración recomendada según tus módulos.'}
              </div>
              <div className="mt-4 text-4xl font-black">{formatCOP(purchaseMode === 'ADDON' ? addonTotal : recommendedPrice)}</div>
              <div className="text-sm text-slate-300">{cycle === 'YEARLY' ? 'COP / año' : 'COP / mes'}</div>
            </div>

            <div className="grid gap-2 rounded-2xl border border-white/10 p-4 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-300">{purchaseMode === 'ADDON' ? 'Base del plan actual' : `Base del plan ${recommendedPlan?.nombre ?? recommendedTier}`}</span>
                <span>{formatCOP(purchaseMode === 'ADDON' ? 0 : cycle === 'YEARLY' ? Math.round(modularQuote.basePriceMonthlyCOP * 12 * 0.9) : modularQuote.basePriceMonthlyCOP)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-300">Activación de módulos</span>
                <span>{formatCOP(purchaseMode === 'ADDON' ? addonTotal : cycle === 'YEARLY' ? recommendedPrice - Math.round(modularQuote.basePriceMonthlyCOP * 12 * 0.9) : modularQuote.modulesSubtotalMonthlyCOP)}</span>
              </div>
              {cycle === 'YEARLY' ? (
                <div className="flex items-center justify-between gap-3 text-emerald-300">
                  <span>Descuento anual aplicado</span>
                  <span>{purchaseMode === 'ADDON' ? 10 : modularQuote.annualDiscountPct}%</span>
                </div>
              ) : null}
            </div>

            <div className="space-y-2">
              <div className="text-sm font-semibold text-white">Módulos seleccionados</div>
              {selectedModules.length ? (
                <div className="space-y-2">
                  {selectedModules.map((moduleKey) => {
                    const item = pricedCatalog.find((module) => module.module === moduleKey)
                    return (
                      <div key={moduleKey} className="flex items-center justify-between gap-3 rounded-xl bg-white/10 px-3 py-2 text-xs text-slate-100">
                        <span>{item?.nombre ?? moduleKey}</span>
                        <span>{formatCOP(cycle === 'YEARLY' ? Math.round(item!.activationPriceMonthlyCOP * 12 * (1 - modularQuote.annualDiscountPct / 100)) : item!.activationPriceMonthlyCOP)}</span>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="text-sm text-slate-300">Selecciona al menos un módulo para construir la recomendación.</div>
              )}
            </div>

            <div className="space-y-2 rounded-2xl border border-white/10 p-4">
              <div className="text-sm font-semibold">
                {purchaseMode === 'ADDON' ? 'Qué pasa después del pago' : `Cobertura del plan ${recommendedPlan?.nombre ?? recommendedTier}`}
              </div>
              {purchaseMode === 'ADDON' ? (
                <div className="text-sm text-slate-300">El sistema marcará estos módulos como habilitados para tu empresa una vez Bold confirme el pago.</div>
              ) : (
                <>
                  <div className="text-sm text-slate-300">
                    {selectedModules.every((moduleKey) => includedModulesForRecommendedTier.has(moduleKey))
                      ? 'Todos los módulos elegidos quedan cubiertos en este plan.'
                      : 'Tu selección requiere un plan superior para cubrir todos los módulos.'}
                  </div>
                  {typeof currentRecommendedDifference === 'number' ? (
                    <div className="text-sm text-slate-200">
                      {currentRecommendedDifference > 0
                        ? `Sube ${formatCOP(currentRecommendedDifference)} frente a tu plan actual en este ciclo.`
                        : `Baja ${formatCOP(Math.abs(currentRecommendedDifference))} frente a tu plan actual en este ciclo.`}
                    </div>
                  ) : current?.tier === recommendedTier ? (
                    <div className="text-sm text-emerald-300">Tu plan actual ya cubre esta combinación.</div>
                  ) : null}
                </>
              )}
            </div>

            <Button
              className="w-full bg-white text-slate-950 hover:bg-slate-100"
              disabled={isPaying || (purchaseMode === 'PLAN' && !recommendedPlan) || (purchaseMode === 'ADDON' && !current)}
              onClick={() => purchaseMode === 'ADDON'
                ? current ? startPayment(current.tier, selectedModules, 'ADDON') : undefined
                : recommendedPlan ? startPayment(recommendedPlan.tier, selectedModules, 'PLAN') : undefined}
            >
              {isPaying
                ? 'Redirigiendo…'
                : purchaseMode === 'ADDON'
                  ? `Pagar ${selectedModules.length > 1 ? 'módulos adicionales' : 'módulo adicional'}`
                  : `Continuar con ${recommendedPlan?.nombre ?? recommendedTier}`}
            </Button>
          </CardContent>
        </Card>
              </div>
            </TabsContent>

            <TabsContent value="rrhh" className="space-y-4">
              <div className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
                <Card className="border-slate-200 bg-[linear-gradient(135deg,#eff6ff_0%,#ffffff_45%,#f8fafc_100%)]">
                  <CardHeader>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <CardTitle>Módulo padre general: {commercialPricing.hrParent.title}</CardTitle>
                        <CardDescription>{commercialPricing.hrParent.description}</CardDescription>
                      </div>
                      <div className="rounded-2xl bg-slate-950 px-4 py-3 text-right text-white">
                        <div className="text-xs uppercase tracking-[0.18em] text-slate-300">Suite completa</div>
                        <div className="mt-1 text-3xl font-black">{formatCOP(cycle === 'YEARLY' ? hrPlanPricing.bundleTotalCOP : commercialPricing.hrParent.monthlyPriceCOP)}</div>
                        <div className="text-xs text-slate-300">{cycle === 'YEARLY' ? 'COP / año' : 'COP / mes'}</div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    <div className="rounded-2xl border border-slate-200 bg-white p-4">
                      <div className="text-sm font-semibold text-slate-900">Enfoque comercial</div>
                      <p className="mt-2 text-sm text-slate-700">{commercialPricing.hrParent.audience}</p>
                    </div>

                    <div className="grid gap-3 md:grid-cols-2">
                      {commercialPricing.hrParent.highlights.map((item) => (
                        <div key={item} className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
                          {item}
                        </div>
                      ))}
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold text-slate-900">Compra completa vs compra por partes</div>
                          <div className="mt-1 text-sm text-slate-600">Puedes vender la suite completa o tomar submódulos individuales según la madurez del cliente.</div>
                        </div>
                        <div className="rounded-xl bg-emerald-50 px-3 py-2 text-right">
                          <div className="text-xs uppercase tracking-[0.16em] text-emerald-700">Ahorro estimado</div>
                          <div className="text-xl font-bold text-emerald-800">{formatCOP(cycle === 'YEARLY' ? hrPlanPricing.savingsCOP : hrPlanPricing.monthlySavingsCOP)}</div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-slate-200 bg-slate-950 text-white">
                  <CardHeader>
                    <CardTitle>Definición de precio recomendada</CardTitle>
                    <CardDescription className="text-slate-300">
                      Valor comercial sugerido para vender RR. HH. como vertical independiente dentro del catálogo de planes.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="rounded-2xl bg-white/10 p-4">
                      <div className="flex items-center justify-between gap-3 text-sm text-slate-300">
                        <span>Suma de submódulos por separado</span>
                        <span className="font-semibold text-white">{formatCOP(cycle === 'YEARLY' ? hrPlanPricing.modulesSubtotalCOP : hrPlanPricing.modulesSubtotalMonthlyCOP)}</span>
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-3 text-sm text-slate-300">
                        <span>Suite completa {commercialPricing.hrParent.code}</span>
                        <span className="font-semibold text-white">{formatCOP(cycle === 'YEARLY' ? hrPlanPricing.bundleTotalCOP : hrPlanPricing.bundleMonthlyCOP)}</span>
                      </div>
                      {cycle === 'YEARLY' ? (
                        <div className="mt-3 flex items-center justify-between gap-3 text-sm text-emerald-300">
                          <span>Descuento anual aplicado</span>
                          <span>{hrPlanPricing.annualDiscountPct}%</span>
                        </div>
                      ) : null}
                    </div>

                    <div className="rounded-2xl border border-white/10 p-4 text-sm text-slate-300">
                      <div className="font-semibold text-white">Lectura comercial recomendada</div>
                      <ul className="mt-3 list-disc space-y-2 pl-5">
                        <li>Vende la suite completa cuando el cliente quiera reemplazar Buk o centralizar RR. HH. en una sola compra.</li>
                        <li>Vende submódulos separados cuando el cliente entre por un dolor puntual: nómina, ATS, desempeño o onboarding.</li>
                        <li>La suite completa ya contempla descuento frente a la suma individual para empujar ticket mayor y menor fricción comercial.</li>
                      </ul>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card className="border-slate-200">
                <CardHeader>
                  <CardTitle>Submódulos incluidos y precio individual</CardTitle>
                  <CardDescription>Catálogo sugerido para vender RR. HH. por partes sin perder la lógica de paquete completo.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {commercialPricing.hrSubmodules.map((item) => (
                    <div key={item.code} className="rounded-[22px] border border-slate-200 bg-white p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold text-slate-950">{item.title}</div>
                          <div className="mt-1 text-xs text-slate-500">{item.code}</div>
                        </div>
                        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                          {item.status}
                        </span>
                      </div>
                      <p className="mt-3 text-sm text-slate-600">{item.description}</p>
                      <div className="mt-4 flex items-end justify-between gap-3">
                        <div>
                          <div className="text-xs uppercase tracking-[0.16em] text-slate-500">Precio sugerido</div>
                          <div className="mt-1 text-2xl font-bold text-slate-950">{formatCOP(cycle === 'YEARLY' ? Math.round(item.monthlyPriceCOP * 12 * 0.9) : item.monthlyPriceCOP)}</div>
                        </div>
                        <div className="text-xs text-slate-500">{cycle === 'YEARLY' ? 'COP / año' : 'COP / mes'}</div>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="almacenamiento" className="space-y-4">
              <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
                <Card>
                  <CardHeader>
                    <CardTitle>Consumo actual de almacenamiento</CardTitle>
                    <CardDescription>Capacidad total usada por la empresa (archivos CRM, subidas, escaneos, backups y S3) frente al límite del plan.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className={cn('rounded-2xl border px-4 py-3 text-sm', storagePanelClass)}>
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-semibold text-slate-900">
                          {storageLevel === 'critical' ? 'Alerta crítica' : storageLevel === 'warning' ? 'Atención' : 'Estado estable'}
                        </span>
                        <span className="rounded-full bg-white/80 px-2 py-1 text-xs font-semibold text-slate-700">{storageUsagePct}% usado</span>
                      </div>
                      <p className="mt-2 text-sm text-slate-700">{storageAlertCopy}</p>
                    </div>

                    {(() => {
                      const usersMeter = planUsage?.meters.find((meter) => meter.key === 'USUARIOS_MAX')
                      if (!usersMeter) return null
                      return (
                        <div className="rounded-2xl border border-slate-200 p-4">
                          <UsageMeter label={usersMeter.label} used={usersMeter.current} limit={usersMeter.max} showRemaining />
                        </div>
                      )
                    })()}

                    {storageUsage?.breakdown ? (
                      <div className="rounded-2xl border border-slate-200 p-4">
                        <div className="mb-2 text-sm font-semibold text-slate-950">Desglose del consumo</div>
                        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm text-slate-600">
                          <span>Archivos CRM</span><span className="text-right font-medium">{formatBytes(storageUsage.breakdown.crm)}</span>
                          <span>Subidas</span><span className="text-right font-medium">{formatBytes(storageUsage.breakdown.uploads)}</span>
                          <span>Escaneos</span><span className="text-right font-medium">{formatBytes(storageUsage.breakdown.scans)}</span>
                          <span>Backups</span><span className="text-right font-medium">{formatBytes(storageUsage.breakdown.backups)}</span>
                          <span>S3</span><span className="text-right font-medium">{formatBytes(storageUsage.breakdown.s3)}</span>
                        </div>
                      </div>
                    ) : null}

                    <div className="grid gap-3 md:grid-cols-3">
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                        <div className="text-xs uppercase tracking-[0.18em] text-slate-500">Usado</div>
                        <div className="mt-2 text-2xl font-semibold text-slate-950">{formatBytes(storageUsage?.usedBytes ?? 0)}</div>
                      </div>
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                        <div className="text-xs uppercase tracking-[0.18em] text-slate-500">Disponible</div>
                        <div className="mt-2 text-2xl font-semibold text-slate-950">{formatBytes(storageUsage?.freeBytes ?? 0)}</div>
                      </div>
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                        <div className="text-xs uppercase tracking-[0.18em] text-slate-500">Capacidad total</div>
                        <div className="mt-2 text-2xl font-semibold text-slate-950">{formatBytes(storageUsage?.totalBytes ?? 0)}</div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 p-4">
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <span className="font-medium text-slate-700">Uso del plan actual</span>
                        <span className="font-semibold text-slate-950">{storageUsagePct}%</span>
                      </div>
                      <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100">
                        <div className={cn('h-full rounded-full transition-all', storageAccentClass)} style={{ width: `${storageUsagePct}%` }} />
                      </div>
                      <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
                        <span>{storageUsage?.filesCount ?? 0} archivos</span>
                        <span>{storageUsage?.foldersCount ?? 0} carpetas</span>
                        <span>Plan actual: {current?.nombre ?? current?.tier ?? 'N/D'}</span>
                        <span>Última carga: {formatDateTime(storageUsage?.lastUploadedAt)}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Capacidad por plan</CardTitle>
                    <CardDescription>Referencia rápida del almacenamiento incluido en cada plan base.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {planStorageSummary.map((plan) => {
                      const isCurrent = current?.tier === plan.tier
                      return (
                        <div key={plan.tier} className={cn('rounded-2xl border px-4 py-3', isCurrent ? 'border-blue-200 bg-blue-50/60' : 'border-slate-200')}>
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <div className="font-semibold text-slate-950">{plan.nombre}</div>
                              <div className="text-xs text-slate-500">{plan.tier}</div>
                            </div>
                            <div className="text-sm font-medium text-slate-700">{plan.storageLabel}</div>
                          </div>
                        </div>
                      )
                    })}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="consumo" className="space-y-4">
              <PlanCapacityPanel
                title="Consumo y límites del plan"
                description="Todos los recursos medibles de tu plan: documentos del mes, registros acumulados y almacenamiento."
              />
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                <p className="font-semibold text-slate-800">Cómo funcionan los límites</p>
                <p className="mt-1">
                  Al 80% recibes un aviso preventivo y al 90% una alerta al administrador. Al llegar al 100% la creación de
                  nuevos registros de ese recurso se bloquea hasta ampliar el plan, pero tus datos existentes siempre quedan
                  disponibles para consulta y exportación.
                </p>
                <p className="mt-1">El detalle de archivos y backups está en la pestaña “Almacenamiento”.</p>
              </div>
            </TabsContent>

            <TabsContent value="historial" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Historial de planes y cobros</CardTitle>
                  <CardDescription>Últimos intentos y pagos registrados para la empresa.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {!invoices.length ? (
                    <div className="text-sm text-gray-600">Aún no hay cobros registrados.</div>
                  ) : (
                    invoices.map((invoice) => (
                      <div key={invoice.id} className="rounded-2xl border border-slate-200 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                "text-xs font-semibold px-2 py-1 rounded",
                                invoice.status === "PAID"
                                  ? "bg-green-50 text-green-700"
                                  : invoice.status === "PENDING"
                                    ? "bg-yellow-50 text-yellow-800"
                                    : invoice.status === "REJECTED"
                                      ? "bg-red-50 text-red-700"
                                      : "bg-gray-100 text-gray-700"
                              )}
                            >
                              {invoice.status}
                            </span>
                            <span className="text-sm font-medium text-slate-900">{formatCOP(invoice.amountCOP)}</span>
                            <span className="text-xs text-slate-500">{invoice.billingCycle === 'YEARLY' ? 'Anual' : 'Mensual'}</span>
                          </div>
                          <div className="text-xs text-slate-500">{new Date(invoice.createdAt).toLocaleString('es-CO')}</div>
                        </div>
                        <div className="mt-2 text-xs text-slate-500">Referencia: <span className="font-mono">{invoice.externalReference}</span></div>
                        {invoice.quotedModules.length ? (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {invoice.quotedModules.map((moduleKey) => {
                              const item = pricedCatalog.find((module) => module.module === moduleKey)
                              return <span key={moduleKey} className="rounded-full bg-slate-100 px-2 py-1 text-[11px] text-slate-700">{item?.nombre ?? moduleKey}</span>
                            })}
                          </div>
                        ) : null}
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="comparacion" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Diferencias entre planes</CardTitle>
                  <CardDescription>Comparativo rápido de funcionalidades, capacidad y almacenamiento CRM.</CardDescription>
                </CardHeader>
                <CardContent className="overflow-x-auto">
                  <table className="min-w-[920px] w-full text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                      <tr className="border-b">
                        <th className="px-3 py-2.5 text-left font-semibold text-slate-900">Funcionalidad</th>
                        {comparisonPlans.map((plan) => (
                          <th key={plan.tier} className="px-3 py-2 text-center font-semibold text-slate-900">{plan.nombre}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {comparisonFeatures.map((feature) => (
                        <tr key={feature.label} className="border-b last:border-b-0">
                          <td className="px-3 py-2.5 text-slate-700">{feature.label}</td>
                          {comparisonPlans.map((plan) => (
                            <td key={`${feature.label}-${plan.tier}`} className="px-3 py-2 text-center">
                              {renderAvailability(feature.availability[plan.tier])}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </CardHeader>
      </Card> : null}
    </div>
  )
}
