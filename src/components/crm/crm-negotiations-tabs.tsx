"use client"

import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Inbox } from 'lucide-react'
import { cn } from '@/lib/utils'

type Props = {
  className?: string
  right?: ReactNode
}

const NEGOTIATION_TABS = [
  { href: '/dashboard/crm/leads', label: 'Bandeja de leads', inbox: true },
  { href: '/dashboard/crm/negociaciones/pipeline', label: 'Pipeline', inbox: false },
  { href: '/dashboard/crm/negociaciones/calendario', label: 'Calendario', inbox: false },
  { href: '/dashboard/crm/negociaciones/actividades', label: 'Actividades', inbox: false },
] as const

export function CrmNegotiationsTabs({ className, right }: Props) {
  const pathname = usePathname() ?? ''
  const [newLeadsCount, setNewLeadsCount] = useState(0)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const res = await fetch('/api/crm/leads/new-count', { cache: 'no-store' })
        const json = (await res.json().catch(() => null)) as { count?: number } | null
        if (!cancelled) setNewLeadsCount(typeof json?.count === 'number' ? json.count : 0)
      } catch {
        if (!cancelled) setNewLeadsCount(0)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className={cn('sticky top-2 z-20 flex flex-wrap items-center gap-2 rounded-[26px] border border-[#2b2e401a] bg-white/96 p-1.5 shadow-[0_16px_32px_-28px_rgba(15,23,42,0.18)] backdrop-blur supports-[backdrop-filter]:bg-white/88', className)}>
      {NEGOTIATION_TABS.map((tab) => {
        const active = tab.inbox ? pathname.startsWith(tab.href) : pathname === tab.href
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={active
              ? 'inline-flex items-center gap-2 rounded-2xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#101010]/18 focus-visible:ring-offset-2 focus-visible:ring-offset-[#f2f2f4]'
              : 'inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#101010]/18 focus-visible:ring-offset-2 focus-visible:ring-offset-[#f2f2f4]'}
          >
            {tab.inbox ? <Inbox className="h-4 w-4" aria-hidden="true" /> : null}
            {tab.label}
            {tab.inbox && newLeadsCount > 0 ? (
              <span className={active ? 'inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white/20 px-1.5 text-[11px] font-bold tabular-nums text-white' : 'inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-sky-100 px-1.5 text-[11px] font-bold tabular-nums text-sky-700'}>
                {newLeadsCount > 99 ? '99+' : newLeadsCount}
              </span>
            ) : null}
          </Link>
        )
      })}

      {right ? (
        <div className="ml-auto flex min-w-0 flex-1 items-center gap-2 sm:flex-none">{right}</div>
      ) : null}
    </div>
  )
}