'use client'

import Link from 'next/link'
import { ChevronRight, ShieldCheck } from 'lucide-react'
import { useI18n } from '@/components/providers/i18n-provider'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import {
  ACCOUNT_INACTIVITY_DELETION_DAYS,
  ACCOUNT_RETENTION_WARNING_DAYS,
  DEFAULT_PERSONAL_TRIAL_DAYS,
  RETENTION_POLICY_LAST_UPDATED,
  RETENTION_POLICY_PATH,
} from '@/lib/retention-policy'

/**
 * Tarjeta informativa (siempre visible) con la política de retención de datos.
 * Solo muestra el título; la descripción completa se abre en un modal para que
 * el usuario entienda que debe hacer clic para ver las reglas.
 */
export default function RetentionPolicyCard({ className, trialDays }: { className?: string; trialDays?: number }) {
  const { t } = useI18n()

  const rules = [
    t('retention.policy.trial', { days: trialDays ?? DEFAULT_PERSONAL_TRIAL_DAYS }),
    t('retention.policy.license'),
    t('retention.policy.inactivity', { days: ACCOUNT_INACTIVITY_DELETION_DAYS }),
    t('retention.policy.warning', { days: ACCOUNT_RETENTION_WARNING_DAYS }),
    t('retention.policy.scope'),
  ]

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className={
            'group w-full rounded-2xl border border-slate-200 bg-white px-5 py-4 text-left shadow-sm transition hover:border-sky-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2 ' +
            (className ?? '')
          }
        >
          <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <ShieldCheck className="h-4 w-4 shrink-0 text-sky-600" aria-hidden />
            <span>{t('retention.policy.title')}</span>
          </div>
          <div className="mt-1 flex items-center gap-2 text-sm text-slate-500">
            <span>{t('retention.policy.clickHint')}</span>
            <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-sky-600" aria-hidden />
          </div>
        </button>
      </DialogTrigger>

      <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-left">
            <ShieldCheck className="h-5 w-5 text-sky-600" aria-hidden />
            {t('retention.policy.title')}
          </DialogTitle>
          <DialogDescription className="text-left">{t('retention.policy.description')}</DialogDescription>
        </DialogHeader>

        <ul className="space-y-3 text-sm text-slate-700">
          {rules.map((rule) => (
            <li key={rule} className="flex gap-2">
              <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-500" />
              <span className="leading-relaxed">{rule}</span>
            </li>
          ))}
        </ul>

        <div className="space-y-3 border-t border-slate-100 pt-4">
          <p className="text-xs text-slate-500">{t('retention.policy.footer')}</p>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>{t('retention.policy.lastUpdated', { date: RETENTION_POLICY_LAST_UPDATED })}</span>
            <Link href={RETENTION_POLICY_PATH} className="font-medium text-sky-700 underline underline-offset-2 hover:text-sky-900">
              {t('retention.banner.actions.policy')}
            </Link>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
