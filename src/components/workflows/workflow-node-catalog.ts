import type { WorkflowNodeKind } from '@prisma/client'
import type { WorkflowNode } from '@/lib/workflows'

export type WorkflowActionKey =
  | 'create_lead'
  | 'create_opportunity'
  | 'send_email'
  | 'send_whatsapp'
  | 'send_notification'
  | 'create_task'
  | 'set_variable'

export type WorkflowFieldDef = {
  key: string
  label: string
  placeholder?: string
  multiline?: boolean
  type?: 'text' | 'email' | 'number' | 'password'
}

export const NODE_KIND_LABELS: Record<WorkflowNodeKind, string> = {
  TRIGGER: 'Disparador',
  HTTP_REQUEST: 'HTTP Request',
  CONDITION: 'Condición',
  DELAY: 'Espera',
  NOTE: 'Nota',
  ACTION: 'Acción',
}

export const NODE_KIND_DESCRIPTIONS: Record<WorkflowNodeKind, string> = {
  TRIGGER: 'Punto de entrada de la automatización (webhook, cron, manual o evento).',
  HTTP_REQUEST: 'Llama a una API externa: método, headers, query, body y autenticación.',
  CONDITION: 'Evalúa reglas AND/OR y deriva el flujo por la rama Sí o No.',
  DELAY: 'Pausa persistente de la ejecución por un tiempo o hasta una fecha.',
  NOTE: 'Nota informativa. No ejecuta ninguna acción ni cuenta como paso.',
  ACTION: 'Operación interna: CRM, correo, WhatsApp, notificaciones, tareas o variables.',
}

/** Ayuda contextual por tipo de nodo (F8). */
export const NODE_KIND_HELP: Record<WorkflowNodeKind, string[]> = {
  TRIGGER: [
    'La configuración efectiva vive en el disparador del workflow (método, auth, respuesta, cron o evento).',
    'No consume pasos ni crea un registro en el historial de ejecución.',
  ],
  HTTP_REQUEST: [
    'Solo se permiten URLs http/https públicas (SSRF bloqueado) y sin redirecciones.',
    'Máximo de llamadas HTTP por ejecución y timeout limitado por el servidor.',
    'La respuesta se puede guardar en una variable con «Guardar respuesta en variable».',
  ],
  CONDITION: [
    'Las reglas se combinan con AND (todas) u OR (alguna) y admiten 14 operadores.',
    '«Detener si no se cumple» está desactivado por defecto en nodos nuevos.',
    'Marca las aristas de salida como Sí (true) o No (false) para dirigir cada rama.',
  ],
  DELAY: [
    'La espera es persistente: el run queda en WAITING y se reanuda solo al vencer.',
    'Puedes usar segundos, minutos, horas o días.',
  ],
  NOTE: [
    'Las notas se atraviesan sin crear paso ni contar en el máximo de 50 pasos.',
    'Sirven para documentar el flujo en el lienzo.',
  ],
  ACTION: [
    'Elige primero la categoría y luego la operación; el formulario se genera desde el catálogo.',
    'Las salidas se referencian como {{steps.<nodo>.<salida>}} en nodos posteriores.',
    'Si dos ramas llegan al mismo nodo, solo la primera lo ejecuta y la otra se registra como OMITIDO (DUPLICATE_JOIN).',
  ],
}

export const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const

export const WORKFLOW_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Borrador',
  TESTING: 'Pruebas',
  ACTIVE: 'Activo',
  PAUSED: 'Pausado',
  ARCHIVED: 'Archivado',
}

/** Operadores de condición expuestos en la UI (F4: 14 operadores). */
export const CONDITION_OPERATORS: Array<{ value: string; label: string; needsValue: boolean }> = [
  { value: 'eq', label: 'es igual (=)', needsValue: true },
  { value: 'neq', label: 'no es igual (≠)', needsValue: true },
  { value: 'gt', label: 'mayor que (>)', needsValue: true },
  { value: 'gte', label: 'mayor o igual (≥)', needsValue: true },
  { value: 'lt', label: 'menor que (<)', needsValue: true },
  { value: 'lte', label: 'menor o igual (≤)', needsValue: true },
  { value: 'contains', label: 'contiene', needsValue: true },
  { value: 'not_contains', label: 'no contiene', needsValue: true },
  { value: 'starts_with', label: 'empieza con', needsValue: true },
  { value: 'ends_with', label: 'termina con', needsValue: true },
  { value: 'exists', label: 'existe', needsValue: false },
  { value: 'not_exists', label: 'no existe', needsValue: false },
  { value: 'empty', label: 'está vacío', needsValue: false },
  { value: 'not_empty', label: 'no está vacío', needsValue: false },
]

export const CONDITION_DATA_TYPES: Array<{ value: string; label: string }> = [
  { value: 'auto', label: 'Automático' },
  { value: 'string', label: 'Texto' },
  { value: 'number', label: 'Número' },
  { value: 'boolean', label: 'Booleano' },
  { value: 'date', label: 'Fecha' },
  { value: 'json', label: 'JSON' },
]

export const WORKFLOW_ACTION_LABELS: Record<WorkflowActionKey, string> = {
  create_lead: 'Crear / actualizar lead',
  create_opportunity: 'Crear oportunidad',
  send_email: 'Enviar correo',
  send_whatsapp: 'Enviar WhatsApp',
  send_notification: 'Enviar notificación interna',
  create_task: 'Crear tarea CRM',
  set_variable: 'Asignar variable',
}

export const WORKFLOW_ACTION_FIELDS: Record<WorkflowActionKey, WorkflowFieldDef[]> = {
  create_lead: [
    { key: 'nombre', label: 'Nombre', placeholder: '{{nombre}}' },
    { key: 'empresaNombre', label: 'Empresa', placeholder: '{{empresa}}' },
    { key: 'email', label: 'Correo', type: 'email', placeholder: '{{email}}' },
    { key: 'phone', label: 'Teléfono', placeholder: '{{telefono}}' },
    { key: 'document', label: 'Documento', placeholder: '{{documento}}' },
    { key: 'ciudad', label: 'Ciudad', placeholder: '{{ciudad}}' },
    { key: 'producto', label: 'Producto / interés', placeholder: '{{producto}}' },
    { key: 'message', label: 'Mensaje / notas', multiline: true, placeholder: '{{mensaje}}' },
  ],
  create_opportunity: [
    { key: 'title', label: 'Título', placeholder: '{{titulo}}' },
    { key: 'description', label: 'Descripción', multiline: true, placeholder: '{{descripcion}}' },
    { key: 'stage', label: 'Etapa', placeholder: 'NEW' },
    { key: 'expectedValue', label: 'Valor esperado', type: 'number', placeholder: '0' },
  ],
  send_email: [
    { key: 'to', label: 'Destinatario', type: 'email', placeholder: '{{email}}' },
    { key: 'subject', label: 'Asunto', placeholder: '{{asunto}}' },
    { key: 'body', label: 'Cuerpo (HTML)', multiline: true, placeholder: '{{mensaje}}' },
  ],
  send_whatsapp: [
    { key: 'to', label: 'Teléfono', placeholder: '{{telefono}}' },
    { key: 'message', label: 'Mensaje', multiline: true, placeholder: '{{mensaje}}' },
  ],
  send_notification: [
    { key: 'title', label: 'Título', placeholder: 'Nueva notificación' },
    { key: 'body', label: 'Mensaje', multiline: true, placeholder: '{{mensaje}}' },
    { key: 'actionUrl', label: 'URL de acción', placeholder: '/dashboard/crm/leads' },
    { key: 'actionLabel', label: 'Etiqueta de acción', placeholder: 'Abrir' },
    { key: 'userId', label: 'Usuario (ID, opcional)', placeholder: 'por defecto, el creador' },
  ],
  create_task: [
    { key: 'title', label: 'Título', placeholder: 'Nueva tarea' },
    { key: 'description', label: 'Descripción', multiline: true, placeholder: '{{descripcion}}' },
    { key: 'priority', label: 'Prioridad', placeholder: 'NORMAL (LOW / NORMAL / HIGH)' },
    { key: 'assignedToUserId', label: 'Responsable (ID de usuario)', placeholder: 'por defecto, el creador' },
  ],
  set_variable: [
    { key: 'variableKey', label: 'Nombre de variable', placeholder: 'resultado' },
    { key: 'variableValue', label: 'Valor', multiline: true, placeholder: '{{respuesta}}' },
  ],
}

export function defaultConfigForKind(kind: WorkflowNodeKind): Record<string, unknown> {
  switch (kind) {
    case 'HTTP_REQUEST':
      return {
        method: 'GET',
        url: '',
        headers: '',
        query: '',
        body: '',
        authType: 'none',
        authToken: '',
        authUsername: '',
        authPassword: '',
        timeoutSeconds: 15,
        responseVariable: '',
      }
    case 'CONDITION':
      // F4: en nodos nuevos el flujo NO se detiene por defecto al no cumplirse.
      return {
        logic: 'AND',
        rules: [{ field: '', operator: 'eq', value: '', type: 'auto' }],
        stopWhenFalse: false,
      }
    case 'DELAY':
      return { value: '1', unit: 'seconds' }
    case 'ACTION':
      return { action: 'create_lead', fields: { nombre: '{{nombre}}', email: '{{email}}', phone: '{{telefono}}' } }
    case 'NOTE':
      return { text: '' }
    default:
      return {}
  }
}

export function summarizeNodeConfig(node: WorkflowNode): string {
  const config = node.config ?? {}
  switch (node.kind) {
    case 'HTTP_REQUEST':
      return `${String(config.method ?? 'GET').toUpperCase()} ${String(config.url ?? '')}`.trim() || 'Sin URL configurada'
    case 'CONDITION': {
      if (Array.isArray(config.rules) && config.rules.length > 0) {
        const logic = String(config.logic ?? 'AND').toUpperCase() === 'OR' ? 'OR' : 'AND'
        return `${config.rules.length} regla(s) ${logic}`
      }
      const operator = String(config.operator ?? 'eq')
      if (operator === 'empty' || operator === 'not_empty') {
        return `${String(config.field ?? '')} ${operator}`.trim() || 'Sin condición'
      }
      return `${String(config.field ?? '')} ${operator} ${String(config.value ?? '')}`.trim() || 'Sin condición'
    }
    case 'DELAY':
      return `${String(config.value ?? '')} ${String(config.unit ?? 'seconds')}`.trim()
    case 'ACTION': {
      const key = String(config.action ?? config.operationKey ?? 'create_lead')
      return WORKFLOW_ACTION_LABELS[key as WorkflowActionKey] ?? key
    }
    case 'NOTE':
      return String(config.text ?? '').slice(0, 120) || 'Nota'
    case 'TRIGGER':
      return 'Configurado en el disparador del workflow'
    default:
      return ''
  }
}
