import type { Metadata } from "next"
import JoinclapPricing from "@/components/joinclap/JoinclapPricing"
import "../joinclap.css"

export const metadata: Metadata = {
  title: "Precios — Joinclap",
  description:
    "Planes y precios de Joinclap. Elige el plan que se ajusta a tu operación: Esencial, Crecimiento o Empresarial.",
  robots: {
    index: true,
    follow: true,
  },
}

export const dynamic = "force-dynamic"

// La página de precios lee el catálogo de la base de datos (misma fuente que
// /dashboard/configuracion/plan). El Website Builder queda suspendido aquí.
export default function PreciosPage() {
  return <JoinclapPricing />
}
