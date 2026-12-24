import { describe, it, expect } from 'vitest'
import {
  createWorkflowContext,
  interpolateWorkflowVariables,
  mergeSteps,
  resolveContextPath,
  resolvePath,
  setContextVariable,
} from '@/lib/workflows/context'

describe('contexto de ejecución (D3)', () => {
  it('separa vars, steps y trigger', () => {
    const context = createWorkflowContext({
      variables: { apiUrl: 'https://api.example.com', secreto: 'interno' },
      triggerKind: 'WEBHOOK',
      payload: { nombre: 'Ana', secreto: 'payload-hack' },
      query: { origen: 'form' },
      method: 'POST',
      meta: { empresaId: 'emp-1', sedeId: 'sede-1' },
    })

    expect(context.vars.secreto).toBe('interno')
    expect(context.trigger.body.secreto).toBe('payload-hack')
    expect(context.trigger.kind).toBe('WEBHOOK')
    expect(context.trigger.query.origen).toBe('form')
  })

  it('el payload nunca sobrescribe variables internas', () => {
    const context = createWorkflowContext({
      variables: { secreto: 'interno', url: 'https://seguro.example.com' },
      triggerKind: 'WEBHOOK',
      payload: { secreto: 'atacante', url: 'http://169.254.169.254/latest' },
    })

    expect(interpolateWorkflowVariables('{{secreto}}', context)).toBe('interno')
    expect(interpolateWorkflowVariables('{{url}}', context)).toBe('https://seguro.example.com')
    expect(interpolateWorkflowVariables('{{vars.secreto}}', context)).toBe('interno')
    // El valor del payload sigue accesible solo por su ruta explícita.
    expect(interpolateWorkflowVariables('{{trigger.body.secreto}}', context)).toBe('atacante')
  })

  it('resuelve alias plano v1 desde el payload', () => {
    const context = createWorkflowContext({
      variables: {},
      triggerKind: 'WEBHOOK',
      payload: { nombre: 'Ana', empresa: 'ACME', direccion: { ciudad: 'Bogotá' } },
    })
    expect(interpolateWorkflowVariables('Hola {{nombre}} de {{empresa}} ({{direccion.ciudad}})', context))
      .toBe('Hola Ana de ACME (Bogotá)')
  })

  it('respeta la precedencia vars → steps → trigger.body → query → headers', () => {
    const context = createWorkflowContext({
      variables: { compartido: 'vars' },
      triggerKind: 'MANUAL',
      payload: { cuerpo: 'body' },
      query: { consulta: 'query' },
      headers: { cabecera: 'header' },
    })
    context.steps.nodo1 = { salida: 'steps' }

    expect(resolveContextPath(context, 'compartido')).toBe('vars')
    expect(resolveContextPath(context, 'salida')).toBeUndefined()
    expect(resolveContextPath(context, 'steps.nodo1.salida')).toBe('steps')
    expect(resolveContextPath(context, 'cuerpo')).toBe('body')
    expect(resolveContextPath(context, 'consulta')).toBe('query')
    expect(resolveContextPath(context, 'cabecera')).toBe('header')
  })

  it('expone el kind del trigger en la ruta legacy {{trigger}}', () => {
    const context = createWorkflowContext({ triggerKind: 'CRON', variables: {} })
    expect(resolveContextPath(context, 'trigger')).toBe('CRON')
    expect(resolveContextPath(context, 'trigger.kind')).toBe('CRON')
  })

  it('ignora rutas de prototype pollution', () => {
    const context = createWorkflowContext({ triggerKind: 'WEBHOOK', variables: {}, payload: { a: 1 } })
    expect(resolveContextPath(context, '__proto__.polluted')).toBeUndefined()
    expect(resolveContextPath(context, 'constructor.prototype')).toBeUndefined()
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })

  it('setContextVariable solo escribe en vars y rechaza claves reservadas', () => {
    const context = createWorkflowContext({ triggerKind: 'WEBHOOK', variables: {} })
    expect(setContextVariable(context, 'cliente', 'Ana')).toBe(true)
    expect(context.vars.cliente).toBe('Ana')
    expect(interpolateWorkflowVariables('{{cliente}}', context)).toBe('Ana')

    expect(setContextVariable(context, 'meta', 'x')).toBe(false)
    expect(setContextVariable(context, 'trigger', 'x')).toBe(false)
    expect(setContextVariable(context, '__proto__', 'x')).toBe(false)
    expect(setContextVariable(context, 'clave con espacios', 'x')).toBe(false)
    expect(context.vars.meta).toBeUndefined()
  })

  it('devuelve vacío cuando la ruta no existe (sin romper el texto)', () => {
    const context = createWorkflowContext({ triggerKind: 'WEBHOOK', variables: {}, payload: {} })
    expect(interpolateWorkflowVariables('valor=[{{no.existe}}]', context)).toBe('valor=[]')
  })

  it('serializa objetos interpolados como JSON', () => {
    const context = createWorkflowContext({
      triggerKind: 'WEBHOOK',
      variables: {},
      payload: { cliente: { nombre: 'Ana' } },
    })
    expect(interpolateWorkflowVariables('{{cliente}}', context)).toBe('{"nombre":"Ana"}')
  })

  it('mergeSteps expone salidas accesibles como {{steps.<nodeId>.<campo>}} (F3)', () => {
    const context = createWorkflowContext({ triggerKind: 'WEBHOOK', variables: {}, payload: {} })
    mergeSteps(context, 'n-http', { status: 200, body: 'ok' })
    mergeSteps(context, 'n-lead', { leadId: 'lead-1' })

    expect(resolvePath(context, 'steps.n-http.status')).toBe(200)
    expect(interpolateWorkflowVariables('{{steps.n-http.body}}', context)).toBe('ok')
    expect(interpolateWorkflowVariables('{{steps.n-lead.leadId}}', context)).toBe('lead-1')
    expect(resolveContextPath(context, 'steps.n-http.status')).toBe(200)
  })
})
