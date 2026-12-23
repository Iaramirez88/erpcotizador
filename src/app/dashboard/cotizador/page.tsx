import { Suspense } from 'react'
import { CotizadorClient } from '@/components/cotizador/cotizador-client'

export default function CotizadorPage() {
  return (
    <Suspense fallback={null}>
      <CotizadorClient />
    </Suspense>
  )
}
