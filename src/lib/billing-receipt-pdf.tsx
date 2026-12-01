import type { ReactPdfComponents } from '@/lib/pdf-template'

type BillingReceiptPdfCoreProps = {
  pdf: ReactPdfComponents
  invoice: {
    statusLabel: string
    planTier: string
    billingCycleLabel: string
    currency: string
    amountCOP: number
    discountPct: number
    externalReference: string
    boldPaymentId: string | null
    paymentMethod: string | null
    paidAt: string | null
    createdAt: string
  }
  empresa: {
    nombre: string
    nit: string | null
  }
}

function formatMoney(value: number, currency: string) {
  try {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(value)
  } catch {
    return `${currency} ${value}`
  }
}

function formatDate(iso: string | null) {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('es-CO', { dateStyle: 'long', timeStyle: 'short' }).format(date)
}

function cell(label: string, value?: string | null) {
  return { label, value: value?.trim() || '—' }
}

export function BillingReceiptPDFCore({ pdf, invoice, empresa }: BillingReceiptPdfCoreProps) {
  const { Document, Page, Text, View, StyleSheet } = pdf

  const styles = StyleSheet.create({
    page: {
      backgroundColor: '#ffffff',
      padding: 36,
      fontSize: 10,
      color: '#0f172a',
      fontFamily: 'Helvetica',
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: 20,
      borderBottomWidth: 1,
      borderBottomColor: '#dbe4f0',
      paddingBottom: 14,
    },
    brand: {
      fontSize: 15,
      fontWeight: 700,
      color: '#0f172a',
    },
    title: {
      fontSize: 20,
      fontWeight: 700,
      marginBottom: 4,
    },
    subtitle: {
      fontSize: 10,
      color: '#475569',
      marginBottom: 2,
    },
    badge: {
      alignSelf: 'flex-start',
      marginTop: 6,
      borderWidth: 1,
      borderColor: '#bfdbfe',
      backgroundColor: '#eff6ff',
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 4,
      fontSize: 9,
      color: '#1d4ed8',
      fontWeight: 700,
    },
    section: {
      marginBottom: 14,
      borderWidth: 1,
      borderColor: '#e2e8f0',
      borderRadius: 14,
      padding: 14,
      backgroundColor: '#f8fafc',
    },
    sectionTitle: {
      fontSize: 11,
      fontWeight: 700,
      marginBottom: 10,
      color: '#0f172a',
      textTransform: 'uppercase',
    },
    amountRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    amount: {
      fontSize: 24,
      fontWeight: 700,
      color: '#0f172a',
    },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    cell: {
      width: '48%',
      marginBottom: 10,
    },
    label: {
      fontSize: 8,
      textTransform: 'uppercase',
      color: '#64748b',
      marginBottom: 3,
    },
    value: {
      fontSize: 10,
      color: '#0f172a',
    },
    footer: {
      marginTop: 6,
      fontSize: 9,
      color: '#64748b',
      lineHeight: 1.5,
    },
  })

  const rows = [
    cell('Plan', invoice.planTier),
    cell('Ciclo', invoice.billingCycleLabel),
    cell('Fecha de pago', formatDate(invoice.paidAt)),
    cell('Método de pago', invoice.paymentMethod),
    cell('ID de transacción', invoice.boldPaymentId),
    cell('Referencia', invoice.externalReference),
    cell('Descuento aplicado', `${invoice.discountPct}%`),
    cell('Fecha de creación', formatDate(invoice.createdAt)),
  ]

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>SGDigital</Text>
            <Text style={styles.subtitle}>{empresa.nombre}</Text>
            {empresa.nit ? <Text style={styles.subtitle}>NIT {empresa.nit}</Text> : null}
          </View>
          <Text style={styles.badge}>Recibo de pago</Text>
        </View>

        <Text style={styles.title}>Recibo de pago</Text>
        <Text style={styles.subtitle}>Comprobante generado por SGDigital para la contratación del plan.</Text>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Resumen</Text>
          <View style={styles.amountRow}>
            <Text style={styles.label}>Total pagado</Text>
            <Text style={styles.amount}>{formatMoney(invoice.amountCOP, invoice.currency)}</Text>
          </View>
          <View style={styles.grid}>
            {rows.map((row) => (
              <View key={row.label} style={styles.cell}>
                <Text style={styles.label}>{row.label}</Text>
                <Text style={styles.value}>{row.value}</Text>
              </View>
            ))}
          </View>
        </View>

        <Text style={styles.footer}>
          Este documento es un recibo de la transacción registrada en la plataforma. Si tienes dudas sobre el
          cargo, contáctanos con el ID de transacción y la referencia indicados arriba.
        </Text>
      </Page>
    </Document>
  )
}
