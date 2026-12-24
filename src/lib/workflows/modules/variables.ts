import { normalizeString } from '@/lib/crm'
import { registerOperation, makeFieldPicker } from '@/lib/workflows/modules/registry'

/**
 * Módulo `variables` (F2). Escribe únicamente en `context.vars` (D3); nunca
 * sobrescribe `trigger.*` ni credenciales. No tiene efecto externo.
 */
registerOperation({
  key: 'variables.set',
  legacyKeys: ['set_variable'],
  category: 'variables',
  label: 'Asignar variable',
  capability: { domain: 'CAPTACION', subdomain: 'WORKFLOWS', action: 'EXECUTE' },
  requiredModules: ['CRM'],
  sideEffects: 'none',
  idempotency: { strategy: 'run-node' },
  fields: [
    { key: 'variableKey', label: 'Nombre de variable', placeholder: 'resultado', required: true },
    { key: 'variableValue', label: 'Valor', multiline: true, placeholder: '{{respuesta}}' },
  ],
  outputKeys: [],
  handler: async (ctx) => {
    const variableKey = normalizeString(ctx.fields.variableKey)
    if (!variableKey) throw new Error('Falta el nombre de la variable')

    const variableValue = ctx.interpolate(normalizeString(ctx.fields.variableValue) || '')
    if (!ctx.setVariable(variableKey, variableValue)) {
      throw new Error('VARIABLE_KEY_INVALID: el nombre de la variable no está permitido')
    }
    return { [variableKey]: variableValue }
  },
})

registerOperation({
  key: 'variables.text.combine',
  legacyKeys: [],
  category: 'variables',
  label: 'Combinar texto',
  capability: { domain: 'CAPTACION', subdomain: 'WORKFLOWS', action: 'EXECUTE' },
  requiredModules: ['CRM'],
  sideEffects: 'none',
  idempotency: { strategy: 'run-node' },
  fields: [
    { key: 'a', label: 'Texto A', multiline: true },
    { key: 'b', label: 'Texto B', multiline: true },
    { key: 'separator', label: 'Separador', placeholder: ' ' },
    { key: 'outputKey', label: 'Guardar en variable', placeholder: 'resultado' },
  ],
  outputKeys: ['text'],
  handler: async (ctx) => {
    const pick = makeFieldPicker(ctx.fields, ctx.interpolate)
    const a = pick('a') ?? ''
    const b = pick('b') ?? ''
    const separator = typeof ctx.fields.separator === 'string' ? ctx.fields.separator : ' '
    const text = `${a}${separator}${b}`.replace(new RegExp(`^${escapeRegExp(separator)}|${escapeRegExp(separator)}$`, 'g'), '')

    const outputKey = normalizeString(ctx.fields.outputKey) || 'resultado'
    ctx.setVariable(outputKey, text)
    return { text, key: outputKey }
  },
})

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

registerOperation({
  key: 'variables.calculate',
  legacyKeys: [],
  category: 'variables',
  label: 'Calcular (aritmética)',
  capability: { domain: 'CAPTACION', subdomain: 'WORKFLOWS', action: 'EXECUTE' },
  requiredModules: ['CRM'],
  sideEffects: 'none',
  idempotency: { strategy: 'run-node' },
  fields: [
    { key: 'a', label: 'Operando A', type: 'number' },
    { key: 'b', label: 'Operando B', type: 'number' },
    { key: 'operator', label: 'Operación', placeholder: 'add (add | subtract | multiply | divide)' },
    { key: 'outputKey', label: 'Guardar en variable', placeholder: 'resultado' },
  ],
  outputKeys: ['result'],
  handler: async (ctx) => {
    const a = Number(ctx.fields.a ?? 0)
    const b = Number(ctx.fields.b ?? 0)
    const operator = normalizeString(ctx.fields.operator) || 'add'

    let result: number
    switch (operator) {
      case 'subtract':
        result = a - b
        break
      case 'multiply':
        result = a * b
        break
      case 'divide':
        if (b === 0) throw new Error('No se puede dividir entre cero')
        result = a / b
        break
      case 'add':
      default:
        result = a + b
    }

    const outputKey = normalizeString(ctx.fields.outputKey) || 'resultado'
    ctx.setVariable(outputKey, result)
    return { result, key: outputKey }
  },
})
