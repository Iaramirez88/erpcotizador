import { describe, it, expect } from 'vitest'
import { buildProviderDocument } from '@/lib/dian/document-builder'

const settings = {
  emisor: {
    nit: '900123456',
    razonSocial: 'Empresa SAS',
    regimen: '01',
    responsabilidades: 'O-47',
    correo: 'facturacion@empresa.co',
    telefono: '601',
    direccion: 'Calle 1',
    municipioCodigo: '63001',
  },
  numeracion: [
    { tipoDocumento: 'FACTURA_VENTA', prefijo: 'FV', desde: 1, hasta: 5000, nroAutorizacion: '18760000001', activo: true },
  ],
}

const payload = {
  ui: {
    buyer: { nombre: 'Cliente', documento: '900654321-7', email: 'c@d.co' },
    items: [{ descripcion: 'Servicio', quantity: 2, unitPrice: 100000, ivaPct: 19, unitCode: 'NIU' }],
    notes: { description: 'Nota' },
  },
}

describe('buildProviderDocument (ISFactura)', () => {
  it('genera un DocumentoFE con tipo, emisor, receptor, items y totales', () => {
    const doc = buildProviderDocument({ provider: 'ISFACTURA', type: 'INVOICE', payload, settings, numero: 'FV-100' }) as Record<string, any>

    expect(doc.tddocumentoelectronico).toBe('01')
    expect(doc.tdoperacionfe).toBe('10')
    expect(doc.numerodocumento).toBe('FV-100')
    expect(doc.emisor.nit).toBe('900123456')
    expect(doc.emisor.ubicacion.codigodepto).toBe('63')
    expect(doc.receptor.nit).toBe('900654321') // quita el DV
    expect(doc.receptor.tddocumento).toBe(31)
    expect(doc.items[0].tributos[0]).toMatchObject({ clase: '01', porcentaje: 19, valor: 38000, valorbase: 200000 })
    expect(doc.totalapagar).toBe(238000)
    expect(doc.notas).toEqual(['Nota'])
  })

  it('usa <auto> cuando no hay número', () => {
    const doc = buildProviderDocument({ provider: 'ISFACTURA', type: 'INVOICE', payload, settings }) as Record<string, any>
    expect(doc.numerodocumento).toBe('<auto>')
  })

  it('detecta cédula (10 dígitos) como persona natural', () => {
    const p = { ui: { buyer: { nombre: 'Persona', documento: '1026559275' }, items: [{ descripcion: 'S', quantity: 1, unitPrice: 1000, ivaPct: 0 }] } }
    const doc = buildProviderDocument({ provider: 'ISFACTURA', type: 'INVOICE', payload: p, settings }) as Record<string, any>
    expect(doc.receptor.tddocumento).toBe(13)
    expect(doc.receptor.tdpersona).toBe(2)
  })

  it('agrupa el resumen de tributos sumando valor y base', () => {
    const p = {
      ui: {
        buyer: { nombre: 'C', documento: '900123456-1' },
        items: [
          { descripcion: 'A', quantity: 1, unitPrice: 1000, ivaPct: 19 },
          { descripcion: 'B', quantity: 1, unitPrice: 1000, ivaPct: 19 },
        ],
      },
    }
    const doc = buildProviderDocument({ provider: 'ISFACTURA', type: 'INVOICE', payload: p, settings }) as Record<string, any>
    expect(doc.resumentributos).toEqual([{ clase: '01', bporcentaje: true, porcentaje: 19, valorbase: 2000, valor: 380 }])
  })

  it('mapea el tipo de nota crédito a tddocumentoelectronico 91', () => {
    const doc = buildProviderDocument({ provider: 'ISFACTURA', type: 'CREDIT_NOTE', payload, settings }) as Record<string, any>
    expect(doc.tddocumentoelectronico).toBe('91')
  })
})

describe('buildProviderDocument (otros proveedores)', () => {
  it('devuelve el payload tal cual para MOCK', () => {
    const doc = buildProviderDocument({ provider: 'MOCK', type: 'INVOICE', payload, settings })
    expect(doc).toEqual(payload)
  })
})
