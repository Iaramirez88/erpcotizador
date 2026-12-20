import Link from 'next/link'
import { ChevronDown, ChevronUp } from 'lucide-react'
import type { ReactNode } from "react"
import { NominaMenuToggle } from '@/components/dashboard/nomina-navigation-context'
import { InfoHint } from '@/components/ui/info-hint'
import { TooltipProvider } from '@/components/ui/tooltip'
import { cn } from "@/lib/utils"

export type ErpBreadcrumbItem = {
  label: ReactNode
  href?: string
}

type HeroStat = {
  label: string
  value: ReactNode
  hint?: ReactNode
  tone?: "neutral" | "teal" | "amber" | "sky"
}

type ErpPageHeroProps = {
  breadcrumbs?: ErpBreadcrumbItem[]
  eyebrow?: string
  title: ReactNode
  /** Acciones que se muestran en la misma línea del título (alineadas a la derecha). */
  titleActions?: ReactNode
  description?: ReactNode
  actions?: ReactNode
  toolbar?: ReactNode
  collapsed?: boolean
  onCollapsedChange?: (collapsed: boolean) => void
  stats?: HeroStat[]
  className?: string
}

const toneClassName: Record<NonNullable<HeroStat["tone"]>, string> = {
  neutral: "border-slate-200/80 bg-white/85 text-slate-950 dark:border-[#444444] dark:bg-[#1c1c1c] dark:text-[#e0e0e0]",
  teal: "border-emerald-200/80 bg-[linear-gradient(180deg,_rgba(236,253,245,0.95),_rgba(255,255,255,0.9))] text-emerald-950 dark:border-[#444444] dark:bg-[#202020] dark:text-[#e0e0e0]",
  amber: "border-amber-200/80 bg-[linear-gradient(180deg,_rgba(255,251,235,0.96),_rgba(255,255,255,0.9))] text-amber-950 dark:border-[#444444] dark:bg-[#202020] dark:text-[#e0e0e0]",
  sky: "border-sky-200/80 bg-[linear-gradient(180deg,_rgba(240,249,255,0.96),_rgba(255,255,255,0.9))] text-sky-950 dark:border-[#444444] dark:bg-[#202020] dark:text-[#e0e0e0]",
}

export function ErpPageHero({
  breadcrumbs = [],
  title,
  titleActions,
  description,
  actions,
  toolbar,
  collapsed = false,
  onCollapsedChange,
  stats = [],
  className,
}: ErpPageHeroProps) {
  return (
    <TooltipProvider delayDuration={150}>
      <section className={cn('sticky top-0 z-30 border-b border-[#2b2e401a] bg-white/96 backdrop-blur supports-[backdrop-filter]:bg-white/88 dark:border-[#444444] dark:bg-[#121212]/94', className)}>
        <div className={cn("px-3 lg:px-3.5", collapsed ? "py-1" : "py-2 lg:py-2.5")}>
          <div className="flex min-w-0 items-center justify-between gap-3">
            <div className={cn("min-w-0", titleActions ? "flex-1" : "", collapsed ? "flex items-center gap-2" : "space-y-1.5")}>
              {!collapsed && breadcrumbs.length ? <ErpBreadcrumbs items={breadcrumbs} /> : null}
              <div className={cn("flex min-w-0 gap-2", titleActions ? "flex-wrap items-center justify-between" : "items-start")}>
                <div className="flex min-w-0 items-start gap-2">
                  {!collapsed ? <NominaMenuToggle /> : null}
                  <h1 className={cn("truncate font-semibold tracking-tight text-slate-950 dark:text-[#e0e0e0]", collapsed ? "text-sm" : "max-w-3xl text-lg lg:text-[1.65rem]")}>{title}</h1>
                  {!collapsed && description ? <InfoHint content={description} className="mt-0.5" /> : null}
                </div>
                {!collapsed && titleActions ? <div className="flex flex-wrap items-center gap-2">{titleActions}</div> : null}
              </div>
              {!collapsed && actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
            </div>
            <div className="flex min-w-0 items-center justify-end gap-2">
              {!collapsed && toolbar ? <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">{toolbar}</div> : null}
              {onCollapsedChange ? (
                <button
                  type="button"
                  onClick={() => onCollapsedChange(!collapsed)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-900 dark:border-[#444444] dark:bg-[#1c1c1c]"
                  aria-label={collapsed ? "Mostrar encabezado" : "Ocultar encabezado"}
                  title={collapsed ? "Mostrar encabezado" : "Ocultar encabezado"}
                >
                  {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </section>
    </TooltipProvider>
  )
}

export function ErpBreadcrumbs({ items, className }: { items: ErpBreadcrumbItem[]; className?: string }) {
  if (!items.length) return null

  return (
    <nav aria-label="Breadcrumb" className={cn('flex flex-wrap items-center gap-1 text-[10px] text-slate-400/90 dark:text-[#b0b0b0]', className)}>
      {items.map((item, index) => {
        const isLast = index === items.length - 1
        return (
          <div key={`${String(item.label)}-${index}`} className="inline-flex items-center gap-1.5">
            {item.href && !isLast ? (
              <Link href={item.href} className="rounded-full px-1 py-0.5 transition-colors hover:text-slate-600 dark:hover:text-[#e0e0e0]">
                {item.label}
              </Link>
            ) : (
              <span className={cn('px-1 py-0.5', isLast ? 'font-medium text-slate-600 dark:text-[#e0e0e0]' : '')}>{item.label}</span>
            )}
            {!isLast ? <span className="text-slate-300/90 dark:text-[#6b6b6b]">/</span> : null}
          </div>
        )
      })}
    </nav>
  )
}

type ErpSectionHeadingProps = {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  className?: string
}

export function ErpSectionHeading({ title, description, actions, className }: ErpSectionHeadingProps) {
  return (
    <div className={cn("flex flex-col gap-1 lg:flex-row lg:items-end lg:justify-between", className)}>
      <div className="flex items-center gap-2">
        <h2 className="text-sm font-semibold text-slate-950 dark:text-[#e0e0e0] lg:text-base">{title}</h2>
        {description ? <InfoHint content={description} /> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2 text-[13px]">{actions}</div> : null}
    </div>
  )
}