/**
 * Barrel de módulos de Workflows (F2).
 *
 * Es el **único** archivo a tocar al habilitar un módulo nuevo: basta agregar
 * un `import './<modulo>'`. El motor, la API y la UI no cambian.
 */
import '@/lib/workflows/modules/crm'
import '@/lib/workflows/modules/crm-operations'
import '@/lib/workflows/modules/email'
import '@/lib/workflows/modules/whatsapp'
import '@/lib/workflows/modules/notifications'
import '@/lib/workflows/modules/variables'

export {
  registerOperation,
  resolveOperation,
  getOperationByKey,
  listOperations,
  listDefinitionCapabilities,
  collectDefinitionActionKeys,
  getCapabilityForActionKey,
  makeFieldPicker,
  type WorkflowOperationContext,
  type WorkflowOperationDefinition,
  type WorkflowOperationHandler,
  type WorkflowFieldDefinition,
} from '@/lib/workflows/modules/registry'
