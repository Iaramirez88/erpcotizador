"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import JoinclapHeader from "./JoinclapHeader"
import JoinclapFooter from "./JoinclapFooter"
import { useJoinclapEffects } from "./useJoinclapEffects"
import {
  CAPACITY_ROWS,
  SHARED_PLAN_INCLUDES,
  formatCapacityValue,
  type PlanCapacityLimits,
} from "@/lib/plan-marketing"

type BillingPeriod = "mensual" | "anual"

type PublicPlan = {
  tier: string
  nombre: string
  descripcion: string
  tagline: string
  forWho: string
  precioMensualCOP: number
  incluye: Array<{ title: string; items: string[] }>
  alcance: string[]
  storageLimitGb: number | null
  limits: PlanCapacityLimits
}

type PublicPlansResponse =
  | { ok: true; annualDiscountPct: number; plans: PublicPlan[] }
  | { ok?: false; error?: string }

const ANNUAL_DISCOUNT = 0.1

function formatCOP(value: number) {
  return `$${value.toLocaleString("es-CO")}`
}

export default function JoinclapPricing() {
  useJoinclapEffects()
  const [period, setPeriod] = useState<BillingPeriod>("mensual")
  const [plans, setPlans] = useState<PublicPlan[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const res = await fetch("/api/public/plans", { cache: "no-store" })
        const json = (await res.json().catch(() => ({}))) as PublicPlansResponse
        if (!cancelled) {
          if (res.ok && "ok" in json && json.ok) setPlans(json.plans)
          else setError(("error" in json && json.error) || "No se pudieron cargar los planes")
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Error inesperado")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => { cancelled = true }
  }, [])

  const featuredIndex = 1 // Crecimiento (el plan del medio) destacado

  return (
    <div className="jc">
      <JoinclapHeader current="precios" />

      <main id="inicio">
        <section className="pricing" id="precios">
          <div className="wrap">
            <div className="section-head reveal">
              <div className="mono">Planes & precios</div>
              <div>
                <h2>Un plan para cada <span className="lime">momento de tu negocio.</span></h2>
                <p>Todos los planes incluyen los módulos de Joinclap. La diferencia está en la capacidad y el volumen que tu operación necesita.</p>
              </div>
            </div>

            <div className="pricing-toggle-wrap">
              <div className="pricing-toggle" role="group" aria-label="Periodo de facturación">
                <button type="button" className={period === "mensual" ? "active" : ""} onClick={() => setPeriod("mensual")}>Mensual</button>
                <button type="button" className={period === "anual" ? "active" : ""} onClick={() => setPeriod("anual")}>Anual <span className="pricing-toggle-badge">-10%</span></button>
              </div>
            </div>

            {error ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}
            {loading ? <div className="rounded-2xl border border-slate-200 bg-white px-4 py-6 text-sm text-slate-600">Cargando planes...</div> : null}

            {!loading && !error && plans.length > 0 ? (
              <div className="pricing-grid">
                {plans.map((plan, index) => {
                  const monthly = plan.precioMensualCOP
                  const annualMonthly = Math.round(monthly * (1 - ANNUAL_DISCOUNT))
                  const annualTotal = annualMonthly * 12
                  const price = period === "anual" ? annualMonthly : monthly
                  const features = plan.incluye.flatMap((group) => group.items)

                  return (
                    <article key={plan.tier} className={`pricing-card reveal${index === featuredIndex ? " featured" : ""}`}>
                      {index === featuredIndex ? <span className="pricing-badge">Más elegido</span> : null}
                      <div className="mono pricing-tag">{plan.tagline}</div>
                      <div className="pricing-name">{plan.nombre}</div>
                      <div className="pricing-price">{formatCOP(price)} <small>COP / mes</small></div>
                      <div className="pricing-cycle">{period === "anual" ? `Facturado ${formatCOP(annualTotal)} al año` : "por mes"}</div>
                      {period === "anual" ? <div className="pricing-save">Ahorras {formatCOP(monthly * 12 - annualTotal)} al año</div> : null}
                      <p className="pricing-desc">{plan.descripcion}</p>
                      <ul className="pricing-features">
                        {features.map((feature) => <li key={feature}>{feature}</li>)}
                      </ul>
                      <p className="pricing-forwho">{plan.forWho}</p>
                      <Link className="btn magnetic" href={`/dashboard/configuracion/plan?plan=${plan.tier}`}>Solicitar demo <span>↗</span></Link>
                    </article>
                  )
                })}
              </div>
            ) : null}

            {!loading && !error && plans.length > 0 ? (
              <>
                <section className="shared-includes reveal">
                  <h3 className="shared-includes-title">Todos los planes incluyen:</h3>
                  <div className="shared-includes-grid">
                    {SHARED_PLAN_INCLUDES.map((item) => (
                      <div key={item.title} className="shared-includes-item">
                        <b>{item.title}</b>
                        <span>{item.desc}</span>
                      </div>
                    ))}
                  </div>
                </section>

                <details className="capacity-compare reveal">
                  <summary>Comparar capacidades por plan</summary>
                  <div className="capacity-table-wrap">
                    <table className="capacity-table">
                      <thead>
                        <tr>
                          <th>Capacidad</th>
                          {plans.map((p) => <th key={p.tier}>{p.nombre}</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {CAPACITY_ROWS.map((row) => (
                          <tr key={row.key}>
                            <td>{row.label}</td>
                            {plans.map((p) => <td key={p.tier}>{formatCapacityValue(p.limits[row.key], row.suffix)}</td>)}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </>
            ) : null}

            <p className="pricing-note">
              Precios en pesos colombianos (COP). El pago anual incluye un 10% de descuento. ¿Tienes una operación con necesidades particulares?{" "}
              <Link href="/#contacto" style={{ color: "#638b1b", fontWeight: 700 }}>Conversemos</Link> y armamos un plan a tu medida.
            </p>
          </div>
        </section>

        <section className="cta" id="contacto">
          <div className="wrap reveal">
            <div className="mono">Tu siguiente paso empieza aquí</div>
            <h2>Haz que tu negocio funcione como <span className="lime">un solo equipo.</span></h2>
            <p>Conoce Joinclap y descubre cómo una operación conectada puede cambiar la forma en que trabajas.</p>
            <a className="btn magnetic" href="https://wa.me/?text=Hola%2C%20quiero%20conocer%20Joinclap%20y%20agendar%20una%20demo." target="_blank" rel="noopener">Solicitar una demostración <span>↗</span></a>
          </div>
        </section>
      </main>

      <JoinclapFooter />
    </div>
  )
}
